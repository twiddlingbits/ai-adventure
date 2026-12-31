# 06M · Thinking media verification

Implementation `51e12df` follows the [plan](PLAN.md) and [decision 060](../../decisions/060-thinking-media.md). See the [three collections side by side](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/README.md#images-voices-and-sound-effects).

## What changed

A common draft built from the three guides exposed a bare effects array, three different description checks and the image packager retaining fields discarded by the parser. Each authoring file now holds an object with a named array, each GM choice has a private one-line description of up to 320 characters, and builds include only validated fields and approved assets. WebP and sound effect entries identify prepared files by `file` and `kind`. Performers use `name` across readings. The GM gets the descriptions in the existing request, with changing cast assignments and ambience in the turn. The author can leave the creative decisions to the GM.

This is a hard cut. Use `voices/voices.json`, a named `effects` array with MP3 filenames and kinds, the new CLI flags and new playtest field names. Rebuild into a fresh directory and start a new save. A changed media identity invalidates an earlier save. The three catalog image lists passed without an edit. There were no tracked catalog casts or effects lists to convert. No live preview or existing save was changed.

## Reproduce

Run in the engine checkout with the sibling catalog available or `AI_ADVENTURE_CATALOG` set to its path.

```sh
node --test tests/thinking/media.test.mjs tests/thinking/voice.test.mjs tests/thinking/game-master.test.mjs tests/thinking/effects-player.test.mjs
npm run check
npm test
npm run test:all
npm run toolkit:test
npm run docs:check
```

The [combined tests](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/tests/thinking/media.test.mjs) use the guides' JSON examples together. They verify build and reload, limits, old input rejection, a single private briefing, a single accepted turn and separation from the public view. The focused run passed 29 checks. The full catalog run passed 1,029 checks, including the existing offline replays. Type checks, both installed starters and author guide checks passed. An initial regression caught a weakened JSON-only instruction. The corrected prompt now explicitly requests only JSON while allowing the additional media fields.

Independent review included 47 focused offline tests and separate probes. It identified a voice audition sending a private GM description to the provider and previously valid files growing over their size limit on build. An explicit generation prompt now goes to both design and save. A validated voice manifest keeps omitted defaults out of the build. Images also check serialized size. The reviewer verified each fix, session isolation, discovery, Undo and effects-only availability.

## Player checks

A disposable local preview of the packed player showed the initially off **Sound effects** checkbox without speech controls. At 1024 × 680 and 390 × 770 an intentionally damaged clip showed **Retry sounds** and left commands available. Switching off effects cleared the error. These checks used simulated responses. No physical phone or real audio was evaluated. No generation credits were spent.

GM feedback on issues, entertainment and optional challenges was off in the browser fixture. The automated fixture supplied empty lists for all three. These were integration checks with no assessment of story quality.
