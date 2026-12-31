# 06Y · Silent WebM illustrations

**Approved for local implementation.** Include the animated Lair and the single-arch exit marker in the local preview. Keep publication separate.

## One choice per illustration

Keep the existing entry in `images/images.json`. The author supplies one file, such as `sleeping-dragon.webp` or `sleeping-dragon.webm`. The extension chooses the renderer. Start with silent VP9 WebM, one video track, no audio track. Use the existing selection description, caption, exits and object targets. Keep cover images unchanged. The Game Master still chooses an illustration by filename. Authors do not need a second file, poster, script or playback settings.

Validate the container, codec, dimensions, duration and lack of audio before packaging. Keep the current limits of 4 MiB per illustration and 24 MiB per set for the first trial. Prefer a small first keyframe, early metadata and a short first cluster so the first frame can appear quickly. Use a fixed camera so the existing clickable areas remain accurate.

## Independent review of the finished loop

Extend the existing [describe-images workflow](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/toolkit/describe-images.mjs) to handle stills and videos together. Keep the same two commands, the same private GM description and the same player-facing caption.

1. Before seeing the review, the authoring assistant lists what must be present, absent or unchanged throughout each view in the adventure’s `tests/` folder. Include opening, return visits, reverse views, alternate states and endings. Include unchanged media when the story changes.
2. `ai-adventure describe-images` prepares anonymous WebM copies that preserve the video frames, order and timing. Strip identifying metadata, filenames and embedded prompts. Keep the ID mapping and revision with the coordinator. Give a fresh video-capable reviewer **only** the `review` object. Withhold the module, captions, tests, prompts, descriptions and prior conversation.
3. Ask the reviewer to watch every complete loop at normal speed, including the transition from the last frame back to the first. Have them describe enduring details and motion separately. Request approximate timestamps for meaningful gestures, appearing or disappearing objects, apparent state changes and distracting jumps. Record what they could actually inspect. Mark missing footage, unsampled intervals and unverifiable motion or joins **unchecked**. A contact sheet can support observations about the frames shown. It cannot establish what happened between them.
4. The authoring assistant matches every anonymous ID to its source and compares the report and actual footage against the module, expected and absent details, and public caption. For example, a paw twitch might fit a sleeping dragon. An eye opening halfway through could wrongly signal that the dragon is awake. Verify exit and object targets separately throughout the loop. Report discrepancies with timestamps, fix clear prompt errors and repeat the review. Bring story choices to the author.
5. Use `ai-adventure describe-images --apply` with the original revision and `images` entries containing only `file` and `description`. Preserve the author’s selection condition and summarize verified appearance and motion within 320 characters. Skip unchecked and reverse views. Keep reverse-view conditions, public captions, targets and other author data intact. The GM receives the existing private description. Keep timestamped observations and coverage in the authoring review, outside runtime data. Reject a stale revision and remove the temporary review copies after use.

Test a mixed set, metadata removal, loop timing, incomplete viewing, a brief mid-loop contradiction, a visible jump at the join, and a changed file between review and apply. Verify that an unchecked clip retains its original text and that only approved private descriptions reach the GM.

## Quick start and repeat visits

1. Show text and controls immediately. Reserve the illustration's aspect ratio. Request the current view first. Do not fetch an alternate state, reverse view, hidden object or offscreen handout until it is needed.
2. Use an inline muted video that starts as soon as it can decode. Loop it locally. Preserve the element and playhead across replies that keep the same file. Pause offscreen video and respect reduced motion. Provide a simple pause or play control. A browser requiring a tap should offer Play.
3. Keep media behind the existing authorized picture route in local and hosted play. Check each file against the current save before sending bytes or confirming a cache match. Serve the correct type, length and single byte ranges. Use a private browser cache with revalidation and a content digest. Never put private illustrations in the public catalog or a shared cache.
4. Keep the live element for repeated loops. Reuse buffered content for an enlarged view where practical. Check revisits by measuring actual transferred bytes. A cache miss can cost another download. A warm cache should need at most a small validation response for unchanged content.
5. During a slow load, leave the story usable. On a network failure offer Try again. On an unsupported format say “This browser can’t play this illustration.” Keep text, named exits and objects available. Avoid automatic download loops.

## Hosting cost and acceptance

The 18-second dragon sample is 834,729 bytes. The 30-second version is 1,616,944 bytes. A thousand full downloads of the longer clip would transfer about 1.62 GB before protocol overhead. The aim is one transfer per viewer for that scene during continuous play, regardless of loop count. Keep the small source file as delivered. Avoid transcoding at request time. Measure requests, bytes, time to first frame and server work before adopting larger assets.

Verify range delivery, response size limits, caching, packaging and actual costs on the intended host before release. If the gateway buffers an entire file or charges for every range, compare a single authorized download per file with progressive delivery. Do not expose private files to solve delivery limits.

Check desktop and phone browsers, slow and interrupted connections, unsupported playback, reduced motion, zoom, room changes, Undo, retries, mute, same-file continuity and expired sessions. Confirm repeated loops make no new server requests. Keep illustration review independent and check the full loop for spoilers, moving targets and distracting motion.
