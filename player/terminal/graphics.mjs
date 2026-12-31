// Discover graphics in the terminal attached to this process. The operating
// system and shell don't tell us what the terminal on the other end can draw.
export function graphicsMode(env, report) {
  if (env.TMUX || env.STY || /^(screen|tmux)(-|$)/.test(env.TERM ?? "")) return;
  const size = /\x1b\[6;(\d+);(\d+)t/.exec(report);
  const height = Number(size?.[1]), width = Number(size?.[2]);
  const measured = width>=1 && height>=1 && width<=256 && height<=512;
  const app = env.TERM_PROGRAM;
  if (env.KITTY_WINDOW_ID || /^(xterm-)?(kitty|ghostty)$/.test(env.TERM ?? "") || app==="ghostty")
    return {protocol:"kitty",width:measured ? width : 10,height:measured ? height : 20};
  if (app==="iTerm.app" || app==="WezTerm")
    return {protocol:"iterm",width:measured ? width : 10,height:measured ? height : 20};
  // Sixel uses absolute pixels. Require cell dimensions as well as device
  // attribute 4 so the picture cannot run into the prompt on a small screen.
  const flags = /\x1b\[\?\d+;([\d;]+)c/.exec(report)?.[1].split(";");
  if (measured && flags?.includes("4")) return {protocol:"sixel",width,height};
}

export async function detectGraphics(input=process.stdin, output=process.stdout, env=process.env) {
  if (!input.isTTY || !output.isTTY || env.TERM==="dumb" || env.TMUX || env.STY ||
      /^(screen|tmux)(-|$)/.test(env.TERM ?? "")) return;
  const raw = Boolean(input.isRaw), flowing = input.readableFlowing;
  let report = "";
  let timer, receive;
  try {
    input.setRawMode(true);
    await new Promise(resolve=>{
      timer=setTimeout(resolve,300);
      receive = chunk=>{
        report+=chunk.toString("latin1");
        if (/\x1b\[\?[\d;]+c/.test(report) || report.length>1024 || report.includes("\x03")) resolve();
      };
      input.on("data",receive);
      input.resume();
      // Ask for the pixel dimensions of a character, then primary device
      // attributes. A terminal that knows neither simply times out.
      output.write("\x1b[16t\x1b[c");
    });
    if (report.includes("\x03")) throw Error("Play canceled.");
    return graphicsMode(env,report);
  } finally {
    clearTimeout(timer);
    if (receive) input.off("data",receive);
    input.pause();
    input.setRawMode(raw);
    // Preserve any keys typed while waiting, including Enter on the title.
    const keys=report.replace(/\x1b\[(?:6;\d+;\d+t|\?[\d;]+c)/g,"");
    if (keys && !keys.includes("\x03")) input.unshift(Buffer.from(keys,"latin1"));
    if (flowing) input.resume();
  }
}

// FFmpeg provides a standard 8-bit indexed BMP. Its palette is BGRA and
// padded scan lines run bottom to top. Each sixel bit paints one vertical pixel.
export function encodeSixel(bitmap) {
  const width=bitmap.readInt32LE(18), height=bitmap.readInt32LE(22);
  const offset=bitmap.readUInt32LE(10), stride=(width+3)&~3;
  if (bitmap.toString("ascii",0,2)!=="BM" || offset!==1078 || bitmap.readUInt16LE(28)!==8 ||
      bitmap.readUInt32LE(30)!==0 || width<1 || height<1 || width>2560 || height>1440 ||
      bitmap.length!==offset+stride*height) throw Error("Invalid terminal bitmap.");
  let data='"1;1;'+width+";"+height;
  const component=i=>Math.round(bitmap[i]*100/255);
  for (let i=0;i<256;i++) {
    const p=54+i*4;
    data+="#"+i+";2;"+component(p+2)+";"+component(p+1)+";"+component(p);
  }
  // Store just the non-empty columns per color, run-length encoding both
  // empty stretches and repeated runs. Each band starts at the left edge.
  for (let y=0;y<height;y+=6) {
    if (y) data+="-";
    const planes=new Map();
    for (let j=0;j<6 && y+j<height;j++) {
      const row=offset+(height-1-y-j)*stride;
      for (let x=0;x<width;x++) {
        const c=bitmap[row+x];
        let plane=planes.get(c);
        if (!plane) planes.set(c,plane=new Uint8Array(width));
        plane[x]|=1<<j;
      }
    }
    for (const [c,plane] of planes) {
      data+="$#"+c;
      for (let x=0;x<width;) {
        const begin=x, value=plane[x++];
        while (x<width && plane[x]===value) x++;
        if (!value && x===width) break;
        const n=x-begin, char=String.fromCharCode(63+value);
        data+=n>3 ? "!"+n+char : char.repeat(n);
      }
    }
  }
  return {width,height,data};
}

// Decode a single authorized frame at the display's resolution. Cache the last
// size, since repainting the same view shouldn't launch another decoder.
export function inlinePicture(mode, decode, trim="") {
  let lastWidth,lastHeight,cached;
  return (columns,rows)=>{
    const sixel=mode.protocol==="sixel";
    const w=Math.min(2560,columns*mode.width);
    let h=Math.min(1440,rows*mode.height);
    if (sixel) h-=h%6;
    if (w<2 || h<2) return [];
    if (w===lastWidth && h===lastHeight) return cached;
    lastWidth=w;
    lastHeight=h;
    cached=[];
    const scale=trim+"scale=w='min("+w+",iw)':h='min("+h+",ih)':force_original_aspect_ratio=decrease";
    const filter=sixel
      ? ["-filter_complex","[0:v]"+scale+",split[a][b];[a]palettegen=stats_mode=single:reserve_transparent=0[p];[b][p]paletteuse=dither=none","-pix_fmt","pal8","-c:v","bmp"]
      : ["-vf",scale,"-pix_fmt","rgb24","-c:v","png"];
    try {
      const bytes=decode([...filter,"-f","image2pipe"]);
      if (!bytes?.length) return [];
      const {width,height,data}=sixel ? encodeSixel(bytes) :
        {width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),data:bytes.toString("base64")};
      if (width>0 && width<=w && height>0 && height<=h && data.length<=16*1024*1024) {
        cached={protocol:mode.protocol,columns:Math.ceil(width/mode.width),
          rows:Math.ceil((sixel ? Math.ceil(height/6)*6 : height)/mode.height),data};
      }
    } catch { /* Always keep the text playable. */ }
    return cached;
  };
}
