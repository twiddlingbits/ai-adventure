# Architecture decision records

The [architecture guide](../architecture/) states the current rules. These records explain the choices behind them. We use a short version of Michael Nygard's [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

| Record | Status |
| --- | --- |
| [001 · Keep the game engine independent](001-engine-independence.md) | Accepted |
| [002 · Resolve the action before telling its story](002-action-results.md) | Accepted for Step 2A.1 |
| [003 · Run every adventure and mode through one engine](003-shared-rules.md) | Classic. See [039](039-thinking-experiment.md) for the separate Thinking trial. |
| [004 · Keep one authoritative state per playthrough](004-playthrough.md) | Accepted |
| [005 · Treat adventures as untrusted data](005-adventure-boundary.md) | Accepted |
| [006 · Let the Game Master interpret language](006-language.md) | Accepted. Transport choice settled by 007. |
| [007 · Let the Game Master choose the next action through callable tools](007-callable-tools.md) | Accepted. Activation settled by 009. |
| [008 · Let an order to use an item include picking it up](008-implied-pickup.md) | Accepted for callable play. Revises 007 on pickup authorization. |
| [009 · Use one live Game Master](009-live-tools.md) | Accepted. Retire structured interpretation. Offline interpreter retention superseded by 013. |
| [010 · Separate placement, visibility and reach](010-visible-and-reachable.md) | Accepted for Classic play. |
| [011 · One callable turn across providers](011-provider-turns.md) | Accepted. Update the live step budget and support OpenAI. Offline sequence check superseded by 013. |
| [012 · Visibility, passage and alternative items](012-route-conditions.md) | Accepted for Classic. Extend 010 to exits. |
| [013 · Test the same actions the Game Master uses](013-author-testing.md) | Accepted for 3E.2 planning. Retires the offline English interpreter in 009 and 011. |
| [014 · Let the Game Master correct tool arguments](014-tool-corrections.md) | Accepted. Bound corrections within the existing turn. |
| [015 · Revise a puzzle with one authoring format](015-authoring-rules.md) | Accepted. Format 4 and local change review. |
| [016 · Name the state an object can change](016-named-properties.md) | Accepted. Format 5, inventory and route vocabulary. |
| [017 · Read each condition directly](017-condition-syntax.md) | Accepted. Format 6 Boolean comparisons and explicit negatives. |
| [018 · Write a single condition directly](018-single-condition.md) | Accepted. One object or an all-of list in format 6. |
| [019 · Resolve endings after each game action](019-endings.md) | Accepted. Format 7 ordered endings. |
| [020 · Describe a visible object where it is](020-object-descriptions.md) | Accepted. Format 7 object scenery. |
| [021 · Write the obstacle directly](021-blockers.md) | Accepted. Format 8 reach and ordered refusals. |
| [022 · Containers and atomic effects](022-containers-and-effects.md) | Accepted. Format 9 fixed containers and one ruling for multiple changes. |
| [023 · Conditional action results](023-conditional-results.md) | Accepted. Format 10 selects one public observation after a successful change. |
| [024 · Integer properties and comparisons](024-integer-properties.md) | Accepted. Format 11 replaces standalone counters with integer object properties. |
| [025 · Automatic property changes](025-automatic-properties.md) | Accepted. Format 13 replaces supply and refill. |
| [026 · Action parameters](026-action-parameters.md) | Accepted. Format 14 separates checked inputs from effects. |
| [027 · Objectives](027-objectives.md) | Accepted. Format 15 combines main and optional goals. |
| [028 · Player and position](028-player-and-position.md) | Accepted. Format 16 shares property rules and location scope. |
| [029 · Movement and consequences](029-movement-and-consequences.md) | Format 17 extends effects, blockers and conditions. |
| [030 · Step timing](030-step-timing.md) | One tick per action. Timing refined in 031. |
| [031 · Execution lifecycle](031-execution-lifecycle.md) | Format 19 defines phase order and single movement. |
| [032 · Global timing](032-global-timing.md) | Format 20 adds locations and turn end. |
| [033 · Shared verbs](033-shared-verbs.md) | Format 22 matches verbs and targets and supports compact testing. |
| [034 · Object transfers](034-object-transfers.md) | Format 23 uses typed object inputs, constrained containers and one object movement effect. |
| [035 · Contextual hints](035-contextual-hints.md) | Format 24 isolates solution outlines from ordinary play. |
| [036 · Classic language](036-classic-language.md) | Format 25 simplifies action vocabulary, objectives and narration. |
| [037 · Portable containers](037-portable-containers.md) | Format 26 separates carrying, closure and contents. |
| [038 · Classic acceptance](038-classic-acceptance.md) | Separate engine checks, live language trials, creator experience and human judgment. |
| [039 · Thinking experiment](039-thinking-experiment.md) | Test a prose module and a playthrough notebook separately from Classic. |
| [040 · Incremental notebook](040-incremental-notebook.md) | Return edits and narration together. Correct a bad batch against the original snapshot. |
| [041 · Paired Thinking games](041-paired-thinking.md) | A local web rehearsal of two Classic stories, with private session records. |
| [042 · Repository layout](042-repository-layout.md) | Use parallel mode directories and share only what both use. |
| [043 · Thinking prompt cache](043-thinking-cache.md) | Reuse the instructions and module. Keep each playthrough outside the cache boundary. |
| [044 · Thinking scene and voice](044-thinking-scene-and-voice.md) | Keep a public scene alongside private notes and let the author direct the narration style. |
| [045 · Illustrated Thinking](045-illustrated-thinking.md) | Author-selected themes, prepared pictures by filename and session-scoped discoveries. |
| [046 · Thinking browser moves](046-thinking-browser-moves.md) | Keep gestures, progress and service tier within the ordinary turn. |
| [047 · Adventure folders](047-adventure-folders.md) | One editable source folder and one runnable build per adventure, with a shared local picker. |
| [048 · Shared Classic rules](048-classic-world.md) | Scores, commands without objects, world events, travel priority and repeatable draws. |
| [049 · Classic patrols and transfers](049-classic-roaming.md) | Checked object transfers, optional routes and contact after travel. |
| [050 · Fresh portable items](050-classic-offstage.md) | Use explicit system endpoints and keep consequences in the story. |
| [051 · World rules after travel](051-classic-step-resolution.md) | Use ordered stages, position tests and travel blockers for moving characters. |
| [052 · Light, sight and travel](052-classic-visibility.md) | Let authors decide when to permit travel in darkness and check what the player can see. |
| [053 · Hosted guest play](053-guest-play.md) | Allow same-origin guests, keep private game files and limit paid calls across workers. |
| [054 · Author distribution](054-author-distribution.md) | Package the reusable engines and player separately from approved releases and site operations. |
| [055 · Independent checkouts](055-independent-checkouts.md) | Read published games from an optional sibling clone during engine development. |
| [056 · Package interfaces](056-package-interfaces.md) | Ship one toolkit for browser previews, embedded apps and hosted play. |
| [057 · Thinking openings](057-thinking-opening.md) | Let the GM present the first scene from prose and save the result before the player acts. |
| [058 · Spoken Thinking](058-spoken-thinking.md) | Direct speech during a normal GM turn and play authorized recordings separately. |
| [059 · Thinking casts](059-thinking-cast.md) | Keep voices portable by name and recordings separate from host accounts and private observations. |
| [060 · Thinking media](060-thinking-media.md) | Use named lists for images, voices and sound effects in author files, GM briefings and playtest observations. |
| [061 · Mixed Thinking narration](061-thinking-narration.md) | Choose named recordings for exact passages alongside live speech. |
| [062 · Thinking backgrounds and captions](062-thinking-backgrounds.md) | Keep music and ambience on one loop and give image recordings a single public script. |
| [063 · Game identity](063-game-identity.md) | Keep a stable ID and title in each game and share the Lantern listing format across engines. |
| [064 · Player pages](064-player-pages.md) | Ship the HTML body with each browser entry point. |

Add a numbered Markdown file when a choice will constrain future work and its reasons would be easy to lose. Describe the context, decision, consequences and how to verify it. Link the new record here. If a later decision replaces one, mark the old one superseded and link both ways. Keep the original reasoning available.
