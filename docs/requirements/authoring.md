# Creating and testing an adventure

**A creator should be able to describe the intended experience, try it and change their mind without learning to program.** Preserve the author’s intent through revisions. Show where a requested guarantee exceeds the chosen mode.

**For an adventure that uses supported mechanics, a creator working with an AI assistant should be able to produce a better game with less time, cost and custom code than the same team starting from scratch.** [Test that promise](authoring.md#authoring-tests) through the first playable version and a later revision.

**Adding an adventure that uses existing mechanics must eventually require zero changes to the engine.** A fare box, a treasure chest and a flashlight can share rules for possession, reach and changing an object's state. The author decides what fits, what happens and how it should feel. Give the Game Master room to judge and describe the attempt. Write code for the parts that must work the same way every time. When a genuinely new mechanic needs its own algorithm, the long-term goal is to add it through an [extension](#adventure-extensions).

**Write a shared rule once.** In Classic an author can give a spell no physical target, report a score independently of a win or loss, and set one deadline for the adventure. Put reusable values on the world and choose which assignments draw from a range or a percentage. An author must be able to repeat a run and check the results without a live model. See the [Classic file reference](../../authoring/classic/FORMAT.md#shared-rules-and-chance).

## What an adventure describes

The **adventure definition** is what the author puts in the adventure file. The **game state** records what is true in one playthrough. The file says how many rings summon the tram and where the token starts. The state says how many times this player has rung the bell and where the token is now.

One versioned definition can start any number of independent runs. Stable IDs keep a renamed innkeeper or an edited description from breaking a puzzle. Use plain language wherever judgment is enough. Specify exact conditions when they matter.

| Part | Author supplies |
| --- | --- |
| Identity and world | Title, ID, author, pitch, format and content versions, estimated difficulty and play time, content notes, setting, era, physical and social rules, vocabulary, premise and opening. |
| Player experience | In the creator’s words, what the player should feel, what decisions should matter, how hard the game should be, how much guidance to give and which surprises to protect. |
| Game Master | Mode, viewpoint, tone, humor, brevity, sample lines, subjects to avoid and limits on improvisation. A sarcastic narrator still gives honest clues. |
| Player | Role and description, name default, initial knowledge, relationships, location, clothing and starting possessions. The player chooses their display name. |
| Place and routes | Stable features, first impressions, details, conditional scenery, light, exits and destinations. Indicate when a path becomes visible or usable and whether it is reversible. Doors, directions, paths and actions such as boarding a ferry can all move a player. Both faces of a door share one state. |
| Objects | Names, aliases, properties, portability, initial placement, possible states, descriptions at different levels, interactions and optional treasure value. |
| Characters | Identity, voice, location, mobility, possessions, knowledge, relationships, motives, fears, secrets, possible concessions and requirements for help or trade. |
| Challenges | Trigger, required facts, strict or flexible method, consequences, failure feedback, clues, hints and whether the event can repeat. |
| Goals and endings | Public objective, testable win and loss conditions, milestones, optional scoring and narrative consequences. Count distinct treasures once. A goal can combine discoveries, reaching a place, recruiting a friend or closing a deal. |

### Description, rules and Game Master guidance

Keep three kinds of author input distinct. The following is how a creator might describe the bell to an authoring assistant.

| Author input | Example | How the game uses it |
| --- | --- | --- |
| Description | An old brass signal bell, polished by generations of travelers. | Establish visible details and atmosphere. |
| Rules | Payment releases the bell. Two paid rings summon the tram once. The bell continues to work afterward. | Encode the prerequisite, bounded progress, one-time arrival and repeat behavior in validated data. Keep the threshold private. |
| Game Master guidance | Let the echo emphasize how alone the traveler is. Describe what the tram does. Leave the player to work out the signal. | Shape the telling. “The bell rings. Nothing happens.” can be enough after arrival. |

**Decide what must survive a retelling.** Give the Game Master facts by default. Distinguish three cases in the result of each action, including each step in an order.

| What the author provides | Example | What to verify |
| --- | --- | --- |
| Ordinary observation | The lamp is burning. | Describe the light in context. The flame and inventory agree. |
| Essential discovery | The echo returns as two short notes followed by one long note. The notebook shows the same order in marks. | Preserve the source, count, order and relative durations. Let the Game Master choose the words. |
| Literal text | An inscription reads “One fare. Two rings.” | Include those exact words and punctuation when read. |

Record the discovery once, independently of narration. Allow repeat observations. Keep the fact in the journal and available to the Game Master until undone. On narration failure give the confirmed information without repeating the action. Check essential meaning through evaluations, never through phrase matching in play. Keep the separate guarantee for interrupting warnings.

Set the world and voice once. Add a short direction at a place, object, character, interaction or puzzle only where it helps. Apply only guidance relevant to the scene and outcome. Preserve exact wording where the words matter, such as **“One fare. Two rings.”** on reading. Keep sample replies optional. A secret embedded in a direction like “don't tell them it takes two rings” can still spoil the puzzle. Keep undiscovered text and private rules out of normal Classic briefings.

In Thinking the author can write the same intent as referee notes. Distinguish what the player sees, the constraints, and what can be invented. Compare at least one plan absent from the notes with one that violates a constraint. See [the trial](thinking.md).

### Where can an object go?

**“Throw the token over the railing into the ravine.”** Preserve the object, method, destination and intended result. A ravine can be visible scenery without being a location in the game. A player can also name a place that doesn't exist. Neither a noun in the description nor a player's assertion creates a destination. A valid room elsewhere on the map still needs a permitted transfer from here.

| Adventure rule | Result |
| --- | --- |
| The tram has no such transfer or loss rule (2A.1). | Explain the limit and confirm the player still has the token. Never drop it locally, invent a room or narrate a change of heart. A clearly requested drop at the player's feet works. Clarify a genuinely ambiguous destination. |
| An authored throw reaches a lower ledge (later example). | Move the same token there if the route permits it. Keep it recoverable. Reveal the landing only if observable. |
| An authored throw can lose an item beyond reach (Step 3 fixture). | Record the item as lost, without creating a room. Continue if a replacement or another route remains. |
| Losing the only usable fare before payment satisfies an explicit failure condition (Step 3 fixture). | Resolve loss and defeat together, explain why the journey is over and offer undo or restore a named save. Restore the token, objective, knowledge and history together. |

The engine can recognize an unwinnable state when the author defines what proves it. Test the condition against the resulting state, including any alternate route. Never declare defeat from the model's guess or from a missing item alone. Require a recovery path or explicit recoverable ending for indispensable losses. A general solver for arbitrary stories is unnecessary.

### Creating a game without technical knowledge

> Set my adventure in a dysfunctional Silicon Valley startup. I'm the new VP of Engineering. I have three weeks to prevent bankruptcy. Make it funny, with about 15 locations and eight characters.

**Start with an assistant that can run local tools.** The assistant can write the adventure and its cases, run the engine, inspect results and revise the draft. The creator works in plain language. The assistant's model may run remotely. What matters is whether its client can use the local runner.

**Possible future work.** Revisit browser-only authoring with a hosted chat such as Claude.ai. A dedicated chat exchange workflow, manual turn relays and remote runner access are outside the required milestones. Ordinary adventure file imports remain in Step 7. No feature or release depends on a cloud chat operating the engine.

By Step 7, the website's **Create an adventure** guide provides a starter file and a prompt for an assistant that can work with local files and tools. The creator needs no coding or JSON knowledge. The assistant handles the commands.

1. **Describe the intended experience.** The assistant asks a few design questions. “Should the player feel the pressure of a deadline or have time to explore every office?” and “Should a good argument change the board’s mind?” lead to different games.
2. **Approve an outline.** The assistant suggests mechanics that serve the answers. For example, advance the calendar only when the player commits to a major decision. Show the likely cost of each commitment. Let the creator accept or change those choices.
3. **Get a playable file.** The assistant returns one self-contained JSON adventure and offers a separate walkthrough for the creator. Keep the walkthrough and hidden solutions out of the player interface.
4. **Import privately.** The creator selects the file on the website. The site validates it and shows the title, version and content notes before play. A blocking error explains why the file cannot run. A warning calls attention to a possible design problem that the creator can playtest.
5. **Fix and revise.** Show errors in plain language, such as “The west door in the kitchen leads nowhere. Should it open into the garden?” Offer a copyable report with the relevant fields and IDs. The creator chooses what to send back to the assistant and imports the corrected file. The site never sends a private game or transcript to the creator's assistant automatically.
6. **Test the experience.** Play through the story. Did the player feel the intended pressure? Could they win? Ask for changes such as “Give players a warning before payroll.” Preserve unrelated choices. Step 8 explores automating the repetitive parts of this process.

Provide Markdown guides for assistants and creators, a human-readable site generated in Take a Lantern from the published package with [tzDocs](https://turnzero.ai/tzdocs/), a starter adventure, sample prompts, versioned JSON Schema, validation and walkthroughs. Teach a first room, connected exits, an NPC route, a puzzle, a custom interaction, testing and sharing. Give the assistant instructions, supported operations and a validated example matched to the file format version. Include a failed attempt alongside the winning walkthrough. Check examples with the upload validator.

An invalid upload creates no playable copy or save. Start a fresh game to play a revision. Restoring an earlier save loads its original version. A creator may share the adventure file, which contains potential spoilers. Each recipient imports an independent private copy with a fresh game. Neither party gets access to the other's saves or transcript. Public catalog entries require separate review.

### Video authoring

An author or assistant can [prepare a Thinking video](../../authoring/thinking/ILLUSTRATIONS.md#make-a-video-with-the-toolkit) with the installed Node CLI. Support private, optional Veo generation and extension, offline request previews and recovery by operation ID without a second submission. Accept an MP4 or WebM from any editor or generator. Leave frame extraction and joining shots to FFmpeg or the author’s editor. The toolkit exports local files without Google access. Preserve sources, keep job files private and validate the silent VP9 WebM before delivery. Sound is a separate optional event. Playback and ordinary installs require no cloud authoring access, Python or FFmpeg.

### How an authoring assistant tests a draft

**In Classic use the same engine as play.** Give the assistant a local, headless test runner first. Load an adventure and a separate set of cases into an isolated, disposable run. Use the same loader, briefing, action checks and turn resolution as the website. Start fresh or branch from a reached test position. Keep test expectations, separate answer keys and inspection tools out of both modes. Classic withholds hidden solutions in ordinary play. Thinking includes the author’s entire module and secrets, so check that they stay out of public replies until earned. No deployment, real saves, model key or network access is required for the default checks.

**An assistant can rehearse the Game Master's role.** Give a tool-enabled assistant the same model briefing, available tools and player command. It can request one operation, read the real engine result and continue until it replies or the turn stops. Use a disposable local run. Keep the answers and assertions out of its inputs. An assistant that wrote the game can debug it. Use an independent session for a blind test. A Game Master briefing may suggest solutions, so keep it out of the player UI.

**Local testing and live play.** Deterministic cases and recorded exchanges work without a network or model credentials. The assistant can rehearse via the local driver without the game making a separate provider call. The assistant itself may need a connection or incur charges. For human playtests and language evaluations, use an explicitly selected live model. Support the existing local Terra and direct Gemini paths. Treat Gemini through Turn Zero as a separate hosted option requiring a configured and verified development environment. Keep credentials server-side. A test of one provider or route never certifies another.

**Measure the right participant.** An authoring assistant may be stronger or weaker than the deployed model, and may know the answer from writing the puzzle. Record the role, model and settings when known, context provided, access to solutions and who executed the tests. Keep predicted results, engine replays, assistant-led rehearsals, actual live Game Master runs and human play separate. Recheck the same language and starting state on the intended live model. An assistant success never substitutes for a live evaluation.

- **Steps 2–6.** Build up [example evaluations](../../authoring/classic/PRINCIPLES.md#7-run-evaluations-against-the-draft) in the repository as each mechanic arrives. Start with the tram routes. Exercise state transitions with scripted operations. Separately try actual player wording with a live Game Master on approved examples. Label which checks ran. A scripted pass cannot prove that the model understood a sentence or that a puzzle was fun.
- **Step 3E.2.** Keep cases in a separate local file. Record player input, zero or more responses and explicit expectations for each turn. Replay locally to the next unanswered model request, refreshing the available actions after each ruling. Show the player transcript separately from model inputs and author checks. Label scripted turns **wording not checked**. Test language separately on the intended live model. Show the first mismatch, offered IDs and how much of a compound order was checked. A missing reply fails a complete test even when play would preserve earlier progress. Include a deliberately broken route.
- **By Step 7.** Package these checks as a reusable local runner for capable assistants. Also let a creator run the deterministic checks from the private import preview and copy a plain-language report to any assistant. No developer tools or integration required. Use versioned data-only cases with a starting point, ordered moves, expected outcomes, facts that must stay unchanged and information that must stay hidden. Bound time, steps and output. Never execute test code from an adventure.
- **Step 8.** Let a connected assistant draft cases from the creator's goals, run them, propose revisions and replay failures alongside previously passing routes. Offer an optional MCP wrapper over the same runner if it simplifies that workflow. Scope it to the selected draft and disposable test runs. Do not expose live saves, credentials, hosting controls or publication. Live evaluations require consent to send the relevant material to the provider and an explicit cost and call limit.

**Lessons to test in future authoring work.** Two independent authors built a forgery investigation and a radio rescue with the current format. Keep wrong-target and wrong-pronoun tests alongside winning routes. Try a paper date discoverable from either a watermark or a certificate. If the same evidence has several sources, evaluate a single named fact with one check for the ending. Try generating reversible storage and power controls from a short authoring template before adding an engine operation. For counters, test whether a double action should convey evidence from an intermediate stage. Keep these design trials separate from the supported file format.

**Acceptance example.** Ask for a bell that needs three rings but leave the old two-ring inscription. A rule-only winning route can pass. A separate case follows the inscription and reports that the tram stayed put after the promised second ring. Show the first mismatch, expected and observed facts, a short reproduction and the affected draft version. After correction, rerun the clue route and the route that misses it. Report skipped tests, uncertainties and matters for human play separately. Keep the creator's intended outcome fixed unless they change it.

### Authoring tests

**Compare creation with and without the engine by Step 7.** Start collecting examples of work the engine saves or makes harder as we build the cave. For the comparison, use the same short, unfamiliar design brief, creator, assistant model, tools, quality bar and test cases. Use separate sessions. Build one version as an adventure file and let the coding assistant build the other from scratch however it chooses. Require comparable play, recovery and delivery. Track the reusable engine investment separately from the cost of making each additional game.

1. Measure active creator time, elapsed time, AI usage and cost, custom code, manual interventions and failed checks through a tested, playable game. Include setup, debugging and rework. Record how often the creator needs technical help.
2. Give both versions the same unexpected revision. For example, move a vital clue to a different room and add a second way to discover it. Measure the extra effort and retest previously working paths, including an attempt that misses the original clue.
3. Have players try both versions without knowing how they were built. Vary play order and compare enjoyment, fairness, consistency and how closely each matches the creator's intent. Check wrong actions, spoilers, dead ends and recovery independently. Report creation costs separately from the cost of playing.

Record wins, ties and regressions for each measure. If authors save time but players prefer the other version, the requirement remains unmet. Identify what caused the difference and retest after revising the format, tools or guidance. Repeat with a different kind of adventure before drawing a general conclusion.

**By Step 7, prove the zero-engine-change rule.** Give an independent creator the documented format and the same running site used for the built-in games. They must be able to connect a trigger, required evidence, optional Game Master judgment, permitted outcomes, failure feedback and an ending. Import, play, save, restore and finish both examples below with adventure files alone. No special prompt in application code, custom handler, engine edit or site deployment may be needed. Keep the examples out of the public catalog.

Have the assistant flag unsupported mechanics while outlining the story. Reject unsupported rules on import instead of pretending descriptive prose will enforce them. Exercise the [ambiguous lock condition](thinking.md#open-design-problem--when-the-author-accidentally-specifies-the-method) with an imported file that never passed through guided creation. A missing documented capability is a defect. A request for a genuinely new mechanic is a design question for [B1](#b1-when-does-a-game-need-code).

**The Second Store · Thinking.** A Palo Alto founder wants a $250,000 investment. Collect a paid pilot receipt, get engineer Mira’s signed commitment and show Richard the receipt. Save mid-pitch. Resume, show the commitment and propose releasing further funding only after three stores renew. The engine checks what Richard has actually seen. The Game Master judges the pitch against his concerns about growth and risk. Award the investment once. A thousand free signups or an unseen receipt cannot substitute for a paying customer. A materially better argument can change his mind.

**The Nine O’Clock Plate · Classic.** A host was killed in the study. Leon claims he was on the terrace. Bess claims she was in the kitchen to conceal a silver theft. Record “Bess says she was in the kitchen” in the journal. Do not label it true or false. While the detective visits the darkroom to recover a nine o’clock photograph, Leon moves out of earshot and Bess reaches the study. The plate shows her at the study door holding the silver. Show it to her privately to learn that she saw Leon strike the host. Recover the bronze horse from the umbrella stand. A correct accusation requires testimony and the weapon. Guessing early earns no confirmation. Claiming to have the picture is insufficient. Undo showing it and Bess returns to her cover story. Leon never learned of that interview.

## Adventure extensions

Sometimes the Dungeon Master opens the book and finds a game within the game. The author might want a lock with sliding tiles, a starship navigation simulator or four frogs who insist that visitors sing back an ever longer song. The player should still be able to play by typing ordinary English.

**Both paths are product goals after Step 9.** A creator should be able to describe either kind of mechanic to an AI assistant without writing code or learning the file format.

- **Configure a library extension.** Choose a reviewed, versioned mechanic and change its settings and story. One memory puzzle can become an enchanted altar, a pond of singing frogs or a spaceship override. The site supplies the implementation.
- **Create a new extension.** When the library cannot express the idea, the creator's AI writes and tests a small TypeScript module and includes its compiled JavaScript in the adventure. Once sandboxed imports are available, the creator can play it privately without asking the project maintainers to add code or deploy a new version.

### B1. When does a game need code?

**Once extensions are available, prefer them for new specialized mechanics.** Keep shared responsibilities such as ownership, visibility, committing changes, undo and saves in the engine. First try the adventure file and Game Master. If a new algorithm is necessary, configure a reviewed library extension where possible, then consider an isolated creator extension under [B5](authoring.md#b5-security-requirements). Extend the core only when a shared capability is missing and the existing contract cannot express it safely. Document the reason and test earlier adventures.

| What the author needs | Where it belongs | Examples |
| --- | --- | --- |
| Interpretation, character or judgment | Give the Game Master motives, facts and boundaries in prose. | Judge a pitch, voice the frogs, decide whether a witness sounds nervous. |
| A known set of facts and outcomes | Describe them in the adventure file using existing engine rules. | A fixed combination, a spell requiring three ingredients, a witness's itinerary, a maze of one-way passages. |
| A calculation that must be right every time and is awkward to express with those rules | Consider a small, tested **adventure extension** for that calculation. | Check legal moves in a sliding puzzle or Tower of Hanoi, trace a circuit, generate a solvable dungeon, simulate prices after each trade. |

Try an actual puzzle before adding a new capability. A short fixed tune can use an exact answer. A different tune every game that grows after each successful round needs a reliable way to generate, remember and compare sequences. Keep the surrounding story, rewards and consequences in the adventure file.

### B2. The maze that looks random

In [Will Crowther's original source](https://www.ifarchive.org/if-archive/games/source/adv_crowther.zip), several locations share a description. The movement routine looks up the current location, scans its travel entries for the requested motion and follows the matching destination. The “all alike” maze has a fixed map. See `advdat.77-03-11` sections 1, 3 and 4 and the movement lookup in `advf4.77-03-11`.

The [350-point Crowther and Woods version](https://www.ifarchive.org/if-archive/games/source/adv350-pdp10.tar.gz) supports probability and conditions elsewhere, but its maze routes are fixed too. In `adven.dat`, north from room 42 leads to 42. South leads to 45, and north from 45 leads to 43. Even reversing direction can take you somewhere new. A second maze gives each room a subtly different description. See the travel and vocabulary tables and the motion routine in `adven.f4`.

**What our engine would need for a similar puzzle**

- Give rooms distinct internal IDs. Let several share a public heading and description. Allow an exit to loop to the same room. Define each direction independently, including up and down. Never infer a return route from the compass.
- Honor the author's clues in the narration, **Exits** panel, journal and saved game title. Show visible directions without naming unknown destinations. For intentionally indistinguishable rooms, suppress automatic revisit cues and invented landmarks. A successful loop can sound like another passage. A blocked direction should feel blocked.
- Make exploration pay off. Drop a coin, follow a loop and find the coin again. Take a different route to an identical-looking room and the coin is absent. After saving and resuming, the same experiment must give the same result.

A bell that switches between two authored maps can still use an ordinary condition. Consider an extension if the maze must generate a new solvable layout per run, rearrange passages every five world turns according to a calculation or react to the history of a player's moves. Preserve enough information to reproduce the layout on restore. These are examples for a future adventure. Neither cave step requires a maze.

**An example for a creator's AI**

> Every time I ring the bell, rotate all the maze's passages clockwise. Leave the objects where I dropped them. After four rings I want the original map back.

The assistant could store a single rotation count from zero to three. Each ring adds a quarter turn. A passage that originally led north now leads east. If the player goes east, the module proposes the destination of the original north passage. The harness checks that route against the room's permitted connections and current obstacles. The same rotation determines the visible exits. Ringing four times must restore every direction, including missing exits. Undo the fourth ring and verify the third layout, markers and exit panel all return together.

### B3. A reusable memory puzzle

> Four jeweled buttons surround the altar. The ruby flashes, then the sapphire, then the emerald. The stone voice says, “Your turn.”

The author asks for a Simon-style memory puzzle. Start with three signals, add one after every correct round, win after repeating seven and retry the current round on a mistake. Explain those rules before play. The fourth button is a diamond.

1. **Present the cue.** The harness displays the exact sequence in order, with text labels and screen reader support. Let the player decide when to hide the cue and answer. For this puzzle, replay the same cue after a mistake or a mid-round resume. Never rely on color alone or a real-time deadline.
2. **Understand the player.** In round two the player says, “I press the ruby, sapphire, emerald and ruby again.” The Game Master maps the words to four button IDs in order, preserving the repeat. Ask about an ambiguous button before spending an attempt. Treat one submitted sequence as one puzzle action.
3. **Check the attempt.** The extension compares the submitted IDs with the saved sequence. It reports a mismatch, a completed round or a solved puzzle. The harness applies the adventure's consequences. The Game Master can make the stone voice delightfully smug. It cannot change the score.
4. **Keep the promise of the mode.** In Classic, follow the author's solutions. In Thinking, the player might recruit a companion to sing along if help is allowed. If the author requires the correct sequence, both modes enforce it. If the author also allows a route through the rafters, taking it leaves the altar unsolved.

**Protect the memory challenge.** Last round's correct answer gives away most of the next one. Explain up front that while the puzzle is active, the transcript and journal summarize cues and attempts (“Round two completed”), and command history skips those attempts. Preserve that behavior on resume and undo. Give the Game Master the player's current words. Keep the stored answer and earlier sequences out of its briefing, the panel and ordinary hints. A player's claim that they got it right is never evidence of success.

### B4. How an extension would work with the harness

Use the same small contract for both paths. Each instance declares its identity, version, settings, actions and permitted outcomes. Two altars can use one module without sharing progress. A library reference selects an installed version by ID. A creator's package supplies one self-contained compiled module for its custom mechanic. Keep the TypeScript source and tests available to the creator for revisions. No build scripts or dependency installation run on upload.

| Responsibility | Proposed contract |
| --- | --- |
| Harness | Offer only actions available here and now. For the altar these might be start, submit a sequence and reset, each with a small argument schema. Check access, inputs and the current run revision. |
| Extension | A function such as `execute(action, state, context)` receives validated input, its own saved values, settings and just the read-only facts it needs. Supply a reproducible seed or recorded draws if needed. Identical inputs give identical results. |
| Result | Return proposed next values, observable facts, any authorized cue and a permitted outcome such as `puzzle_solved`. The adventure defines what that outcome does, such as opening a stairway. The harness validates and applies it. |
| Game Master | Receive a brief English update such as “The altar is waiting for four presses. The stairs are still sealed.” On **LOOK** or resume, derive that briefing from current state without running another turn. Narrate only confirmed changes. |

**Keep state in one place.** A module can need no saved values at all. Otherwise the harness stores a small, bounded JSON record per run and instance, such as the sequence, round, failures and completion flag. Pin the module version with the adventure version. Commit the record, ordinary game effects and event history together. Undo and restore must recover them together. Retrying a request cannot change the tune, advance twice or grant another reward. On invalid output, timeout or unavailable version, preserve the save and explain the problem.

Start with explicit player actions. Add a trigger only when a story needs one, such as entering a room, an NPC arriving or a world turn ending. Bound event chains so the result of one extension cannot trigger unlimited work.

### B5. Security requirements

Treat all uploaded code as untrusted, including AI-generated code, private imports and files from known authors. A single file, a successful TypeScript build and passing tests provide no isolation. These requirements apply before enabling creator-written code for any player.

1. **Separate the formats.** Library adventures remain data-only. Reject unknown IDs, unsupported versions, invalid settings and undeclared actions. Accept custom code only in an explicitly versioned package after the security review below. Validate before execution, pin the exact module to the save and identify adventures containing code before play. An upload can never declare itself trusted or replace a library module.
2. **Isolate every call.** Run uploaded code in a fresh, disposable sandbox with no ambient permissions. Never execute it in the page, the application runtime's own JavaScript context or a privileged build process. No network, filesystem, database, environment, credentials, AI calls, external modules, wall clock, background work or memory shared across invocations. Disable independent sources of randomness. Use only seeds or draws supplied by the harness. Expose only copied, bounded inputs. Exclude the full game state, other saves, account data and unrelated conversation.
3. **Enforce limits outside the guest.** Cap code, input, output, stack, guest memory, saved state, CPU, elapsed time, concurrency and total work per turn and player. Include module initialization and output processing. Terminate a runaway call without depending on the module to cooperate. Starting experiments may try 64 KiB of code, 4 MiB of guest memory, 50 ms of execution and 16 KiB of saved state per instance. Measure and adjust before release.
4. **Validate every result.** Accept only schema-checked values and outcomes permitted for this instance, action, mode and current state. A maze can propose an authorized route. It cannot grant a treasure, reveal a hidden room in another quest or issue a new tool call. Treat returned text as untrusted content in both the UI and the model briefing. Never expose host objects or privileged controls.
5. **Fail safely.** On a crash, timeout, invalid result or disabled module, discard all proposed changes, charge no game time and preserve the last good save. Give a useful error without exposing secrets. Support disabling custom execution or a specific version without breaking ordinary games. Keep private code, inputs and saves out of routine logs. Disclose any external processing before upload.

**Implementation candidates.** First investigate [QuickJS inside WebAssembly](https://github.com/justjake/quickjs-emscripten) in an isolated test deployment. Verify compatibility, startup cost, termination and resource limits on the actual [Turn Zero function runtime](https://turnzero.ai/cloud/guides/deploy-functions/). If it cannot satisfy the requirements, evaluate a separate sandbox service with network access disabled, such as [Dynamic Workers](https://developers.cloudflare.com/dynamic-workers/api-reference/), or a restricted interpreter with a bounded instruction set. The choice remains open. Keep custom execution off if isolation cannot be demonstrated.

### B6. Build it progressively after Step 9

Plan each phase separately. The library remains useful even if the sandbox takes longer than expected.

| Phase | Playable result and evidence required to proceed |
| --- | --- |
| 1. First library mechanic | Play the altar from start to finish with one reviewed module shipped with the server. Test wrong answers, repeated symbols, mid-round saves, undo, duplicate submissions and winning exactly once. Verify a second instance or run is unaffected. |
| 2. Reuse through conversation | Have a second creator turn the altar into singing frogs or spaceship warning lights. Change cues, difficulty and failure rules through settings. Play the imported adventure without changing the engine. Document the supported settings and validation errors. |
| 3. Isolated experiment | Run the rotating maze with synthetic data away from live games. Replay identical inputs in fresh sandboxes and compare results. Test forbidden access, excessive computation and output, malformed results, unauthorized effects and isolation between players. Measure time and cost. Require an independent security review and successful retests of its findings before enabling uploaded code. |
| 4. Private creator extensions | Provide a minimal packaging example and validation check. Have a creator's AI supply a new mechanic absent from the library. Import, play, save, restore and revise it without changing engine code, adding a backend handler or deploying the site. Verify old saves, disabled versions, safe failure and recovery. Keep public distribution subject to separate review. |
| 5. Independent author testing | Provide a template, guide and test runner that use the same contract and sandbox limits without a live game or model. Let an assistant exercise 100 memory sequences, check a path to the exit for each generated test maze and replay saved turns. Consider an optional authoring MCP tool once the workflow is clear. |
| 6. Library contributions | With the creator's permission, review a useful mechanic for reuse, document its configuration, test compatibility and publish a versioned library entry. Prove another creator can use it with a data-only adventure. |
