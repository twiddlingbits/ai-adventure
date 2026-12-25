// A selection description goes to the GM. Captions, scripts and generation
// prompts have their own limits and audiences.
export function mediaLine(value, max = 320) {
  return typeof value === "string" && !!value.trim() && value.length <= max &&
    value.isWellFormed() && !/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(value);
}

export function mediaFile(file, extension) {
  if (typeof file !== "string" || !file.endsWith(extension)) return false;
  const value = file.slice(0,-extension.length);
  return /^[a-z0-9][a-z0-9-]{0,58}$/.test(value) &&
    !/^(con|prn|aux|nul|com\d|lpt\d)$/.test(value);
}

export function checkClip(bytes,kind="narration",maxBytes=4*1024*1024) {
  if (!bytes || bytes.length<4 || bytes.length>maxBytes ||
      (bytes.toString("latin1",0,3)!=="ID3" && !(bytes[0]===255 && (bytes[1]&0xe0)===0xe0)))
    throw Error("Expected an MP3 "+kind+" clip.");
}
