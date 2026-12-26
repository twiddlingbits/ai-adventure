# 06Y · Silent WebM illustrations

**Proposal for review.** The player currently accepts WebP. Wait for approval before implementing video.

## One choice per illustration

Keep the existing entry in `images/images.json`. The author supplies one file, such as `sleeping-dragon.webp` or `sleeping-dragon.webm`. The extension chooses the renderer. Start with silent VP9 WebM, one video track, no audio track. Use the existing selection description, caption, exits and object targets. Keep cover images unchanged. The Game Master still chooses an illustration by filename. Authors do not need a second file, poster, script or playback settings.

Validate the container, codec, dimensions, duration and lack of audio before packaging. Keep the current limits of 4 MiB per illustration and 24 MiB per set for the first trial. Prefer a small first keyframe, early metadata and a short first cluster so the first frame can appear quickly. Use a fixed camera so the existing clickable areas remain accurate.

## Quick start and repeat visits

1. Show text and controls immediately. Reserve the illustration's aspect ratio. Request the current view first. Do not fetch an alternate state, reverse view, hidden object or offscreen handout until it is needed.
2. Use an inline muted video that starts as soon as it can decode. Loop it locally. Preserve the element and playhead across replies that keep the same file. Pause offscreen video and respect reduced motion. Provide a simple pause or play control. A browser requiring a tap should offer Play.
3. Keep media behind the existing authorized picture route in local and hosted play. Check each file against the current save before sending bytes or confirming a cache match. Serve the correct type, length and single byte ranges. Use a private browser cache with revalidation and a content digest. Never put private illustrations in the public catalog or a shared cache.
4. Keep the live element for repeated loops. Reuse buffered content for an enlarged view where practical. Check revisits by measuring actual transferred bytes. A cache miss can cost another download. A warm cache should need at most a small validation response for unchanged content.
5. During a slow load, leave the story usable. On a network failure offer Try again. On an unsupported format say “This browser can’t play this illustration.” Keep text, named exits and objects available. Avoid automatic download loops.

## Hosting cost and acceptance

The 18 second dragon sample is 834,729 bytes. A thousand full downloads would transfer about 835 MB before protocol overhead. The aim is one transfer per viewer for that scene during continuous play, regardless of loop count. Keep the small source file as delivered. Avoid transcoding at request time. Measure requests, bytes, time to first frame and server work before adopting larger assets.

Verify range delivery, response size limits, caching, packaging and actual costs on the intended host before release. If the gateway buffers an entire file or charges for every range, compare a single authorized download per file with progressive delivery. Do not expose private files to solve delivery limits.

Check desktop and phone browsers, slow and interrupted connections, unsupported playback, reduced motion, zoom, room changes, Undo, retries, mute, same-file continuity and expired sessions. Confirm repeated loops make no new server requests. Keep illustration review independent and check the full loop for spoilers, moving targets and distracting motion.
