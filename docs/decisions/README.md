# Architecture decision records

The [architecture guide](../architecture/) states the current rules. These records explain the choices behind them. We use a short version of Michael Nygard's [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

| Record | Status |
| --- | --- |
| [001 · Keep the game engine independent](001-engine-independence.md) | Accepted |
| [004 · Keep one authoritative state per playthrough](004-playthrough.md) | Accepted |
| [005 · Treat adventures as untrusted data](005-adventure-boundary.md) | Accepted |
| [006 · Let the Game Master interpret language](006-language.md) | Use one language interpreter and evaluate what it understands. |
| [011 · Provider access](011-provider-turns.md) | Keep credentials, request limits and metering on the server. |
| [039 · Thinking experiment](039-thinking-experiment.md) | Test a prose module and a private notebook. |
| [040 · Incremental notebook](040-incremental-notebook.md) | Return edits and narration together. Correct a bad batch against the original snapshot. |
| [041 · Paired Thinking games](041-paired-thinking.md) | Rehearse two stories locally with private session records. |
| [042 · Repository layout](042-repository-layout.md) | Organize by responsibility. See [065](065-thinking-only.md) for the current layout. |
| [043 · Thinking prompt cache](043-thinking-cache.md) | Reuse the instructions and module. Keep each playthrough outside the cache boundary. |
| [044 · Thinking scene and voice](044-thinking-scene-and-voice.md) | Keep a public scene alongside private notes and let the author direct the narration style. |
| [045 · Illustrated Thinking](045-illustrated-thinking.md) | Author-selected themes, prepared pictures by filename and session-scoped discoveries. |
| [046 · Thinking browser moves](046-thinking-browser-moves.md) | Keep gestures, progress and service tier within the ordinary turn. |
| [047 · Adventure folders](047-adventure-folders.md) | One editable source folder and one runnable build per adventure, with a local picker. |
| [053 · Hosted guest play](053-guest-play.md) | Allow same-origin guests, keep private game files and limit paid calls across workers. |
| [054 · Author distribution](054-author-distribution.md) | Package the reusable engine and player separately from approved releases and site operations. |
| [055 · Independent checkouts](055-independent-checkouts.md) | Read published games from an optional sibling clone during engine development. |
| [056 · Package interfaces](056-package-interfaces.md) | Ship one toolkit for browser previews, embedded apps and hosted play. |
| [057 · Thinking openings](057-thinking-opening.md) | Let the GM present the first scene from prose and save the result before the player acts. |
| [058 · Spoken Thinking](058-spoken-thinking.md) | Direct speech during a normal GM turn and play authorized recordings separately. |
| [059 · Thinking casts](059-thinking-cast.md) | Keep voices portable by name and recordings separate from host accounts and private observations. |
| [060 · Thinking media](060-thinking-media.md) | Use named lists for images, voices and sound effects in author files, GM briefings and playtest observations. |
| [061 · Mixed Thinking narration](061-thinking-narration.md) | Choose named recordings for exact passages alongside live speech. |
| [062 · Thinking backgrounds and captions](062-thinking-backgrounds.md) | Keep music and ambience on one loop and give image recordings a single public script. |
| [063 · Game identity](063-game-identity.md) | Keep a stable ID and title in each game and supply Lantern listings separately. |
| [064 · Player pages](064-player-pages.md) | Ship the HTML body with the browser entry point. |
| [065 · Thinking-only toolkit](065-thinking-only.md) | Use one module format for traditional puzzles and open-ended role-play. |
| [066 · Independent hosts and the public session contract](066-host-contract.md) | Share presentation data and terminal players. Let each engine accept its own kind of input. |
| [067 · Single-engine repository layout](067-repository-layout.md) | Group sources by responsibility and preserve host imports across moves. |

The numbering preserves the original sequence. Earlier records and their supporting plans remain in Git at `7eaa52e`.

Add a numbered Markdown file when a choice will constrain future work and its reasons would be easy to lose. Describe the context, decision, consequences and how to verify it. Link the new record here. If a later decision replaces one, mark the old one superseded and link both ways. Keep the original reasoning available.
