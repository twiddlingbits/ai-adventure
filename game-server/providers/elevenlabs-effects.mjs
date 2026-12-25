const endpoint = "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128";
const musicEndpoint = "https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128";

// Bound the actual bytes as well as the declared size. Never return a partial clip.
async function readEffect(response, maxBytes) {
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const length = response.headers.has("content-encoding") ? null : response.headers.get("content-length");
  if (response.status !== 200 || response.redirected || !response.body ||
      !["audio/mpeg", "audio/mp3"].includes(type) || Number(length) > maxBytes) throw Error();
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > maxBytes) throw Error();
    chunks.push(chunk);
  }
  if (size < 4 || (length !== null && size !== Number(length))) throw Error();
  const bytes = Buffer.concat(chunks);
  const tag = bytes.toString("latin1", 0, 3) === "ID3";
  const frame = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  if (!tag && !frame) throw Error();
  return bytes;
}

/**
 * One allowance for a batch of original music and sound effects prepared by the author.
 * @param {{apiKey:string,fetch?:typeof globalThis.fetch,timeoutMs?:number,callLimit?:number,secondsLimit?:number}} options
 */
export function createEffects({ apiKey, fetch = globalThis.fetch, timeoutMs = 45_000,
    callLimit = 10, secondsLimit = 60 }) {
  if (typeof apiKey !== "string" || !/^[!-~]+$/.test(apiKey)) throw Error("Supply a private ElevenLabs API key.");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000 ||
      !Number.isSafeInteger(callLimit) || callLimit < 0 || !Number.isFinite(secondsLimit) || secondsLimit < 0)
    throw Error("Invalid sound effect limits.");

  /**
   * @param {{text:string,duration:number,loop?:boolean,music?:boolean,confirm:boolean}} input
   * @returns {Promise<Buffer>}
   */
  async function generate({ text, duration, loop = false, music = false, confirm }) {
    if (confirm !== true) throw Error("Confirm sound effect generation before spending ElevenLabs credits.");
    if (typeof music !== "boolean") throw Error("Invalid audio source.");
    if (typeof text !== "string" || !text.isWellFormed() || !text.trim() ||
        Array.from(text.trim()).length > 450 || /[\p{Cc}\p{Bidi_Control}]/u.test(text.trim()))
      throw Error("Describe one original track or sound in 1 to 450 characters on one line.");
    const minimum = music ? 3 : 0.5;
    const maximum = music && loop ? 600 : 30;
    if (!Number.isFinite(duration) || duration < minimum || duration > maximum || typeof loop !== "boolean")
      throw Error("Use a duration of "+minimum+" to "+maximum+" seconds and a boolean loop setting.");

    // Reserve before awaiting any network work. Even a failed or timed-out
    // request may have been charged. Keep the reservation and never retry.
    if (callLimit === 0 || duration > secondsLimit + 1e-9) throw Error("The sound effect batch limit was reached.");
    callLimit--;
    secondsLimit -= duration;
    const controller = new AbortController();
    let status, timer;
    async function receive() {
      // Music has no loop flag. Ask for a clean join and let the author audition it.
      const request = music ? {
        model_id:"music_v2_5",force_instrumental:true,music_length_ms:Math.round(duration*1000),
        prompt:text.trim()+(loop ? " Instrumental background loop. Match the end to the beginning without an intro, outro or fade." : ""),
      } : {model_id:"eleven_text_to_sound_v3",text:text.trim(),duration_seconds:duration,loop};
      const response = await fetch(music ? musicEndpoint : endpoint, {
        method: "POST", signal: controller.signal, redirect: "error",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify(request),
      });
      status = response.status;
      return readEffect(response,(music && loop ? 10 : 1)*1024*1024);
    }
    try {
      const deadline = new Promise((_, reject) => { timer = setTimeout(reject, timeoutMs); });
      return await Promise.race([receive(), deadline]);
    } catch {
      controller.abort();
      if (status === 401 || status === 403)
        throw Error("ElevenLabs denied access. Check the API key and its "+(music ? "Music" : "Sound Effects")+" permission.");
      if (status === 429) throw Error("ElevenLabs reached a rate or credit limit. Check usage before retrying.");
      throw Error("ElevenLabs "+(music ? "music" : "sound effect")+" generation failed. Check usage before retrying.");
    } finally {
      clearTimeout(timer);
    }
  }

  return { generate };
}
