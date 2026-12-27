# What every player should be able to count on

**The challenge is figuring out what to do. Players should be able to say it in their own words.** Keep the satisfaction of mapping an unfamiliar place and working out a puzzle. Add the freedom to earn trust, bargain or try an idea nobody anticipated.

Our goal is a website where you can **play a built-in text adventure or bring your own**. Choose a story, give your character a name and read the opening scene. At the prompt, type what you would actually try.

> **› I ask Pip to distract the dragon while I tie the rope to the basket.**
>
> Pip draws a deep breath. “How distracting do you want me to be?” The dragon opens one eye.

**Make the harness as simple as possible, but no simpler. Give the AI excellent context, useful tools and responsibility for the things it does well.** Keep one authoritative record of each fact and one place to enforce each rule. Before adding an operation, show the player experience it would enable. Before removing one, prove that the same choices, consequences and recovery still work. Count the complexity an author or the Game Master must absorb, too.

**People design the interactive story, the world, the characters, the puzzles and the atmosphere.** They decide what players can discover, which choices matter and how those choices shape the ending. One creator might want players to agonize over spending the last of their lamp oil on a side passage. Another might want them to laugh about the time they convinced a dragon to help with a rescue. An AI assistant helps the creator turn those ideas into a playable adventure. During play, the AI Game Master brings that vision to life.

**Think of a tabletop Dungeon Master opening a purchased adventure at the table.** The book gives them the world, the people who live there, the secrets and the challenges. The players supply ideas the author never anticipated. A good Dungeon Master knows when to follow the book, when to improvise and how to keep tonight's story consistent with what happened last time.

## One website, many adventures

The local picker shows the selected Thinking and Classic stories together. Default to **Test + catalog** and let the developer select **Catalog** or **Test** for the current tab. On the published site, show only the approved catalog. Keep the local selector, test games and their assets out of the public build. A public listing may appear before online play is available. Give each a representative public cover, a short description and a discreet engine label. Display the author's difficulty and estimated play time when supplied. List available media as **Illustrations · Video · Audio** in that order, omitting absent features. Count stills and videos independently. Recordings, sound effects, background loops and enabled live narration count as audio. Use **Text only** when none apply. Ignore covers and cast lists. Keep each engine’s settings and saves separate. Opening one game must preserve a compatible journey in the other engine.

Use **Take a Lantern** and **Adventure's Next level** on the public-facing menu. Link the header to **History of Adventure** and **About**. Both pages must work without starting a game or sending a move. Thinking uses the same basic arrangement for stories, moves, exits, inventory and tasks with or without pictures. Give the text space to fill the screen when there is no art.

Authors maintain one source folder per adventure. Build a playable copy with only the runtime files. A build must work without the source or author notes. Listing a folder in the local picker never publishes it. See [adventure folders](../decisions/047-adventure-folders.md).

The website hosts the conversation and shows what the player knows. The author supplies an adventure. The Game Master interprets, plays the cast and tells the story. The application remembers each playthrough and handles recovery. Keep these boundaries whichever mode is running. A fresh game starts from the original world.

**Web first, with room for a mobile app.** The website must work well on phones from Step 1. A future native mobile app would live alongside the website in this repository and use the same backend, adventures, engine, rules and saves. Keep the turn API independent of browser controls. Clients send intent and display the same player-visible facts. Once account saves are available, a signed-in player should be able to start on the web and later resume in the app at the same turn, with the same inventory and discoveries. Guest saves stay private to their session unless the player links them. Native app development, mobile authentication and cross-client testing belong to a later, separately planned milestone.

The test for both modes is whether an intelligent, unexpected attempt gets a fair, consistent response. Authors should make restrictions understandable from clues in the world. Where a restriction has no plausible explanation, acknowledge the limitation and flag it for playtesting.

## Authority and recovery

Give the Game Master excellent context. Keep one record of the current world for each playthrough. In [Classic](classic.md) code checks each requested action before narration. In [Thinking](thinking.md) we are testing whether the model can judge consequences and maintain that record directly. Do not claim an authored constraint is guaranteed simply because the model has read it. Both modes must isolate games, bound cost and preserve the last good turn when a request fails.

## Playing the game

These requirements describe the complete text experience. Each capability enters scope at its numbered step. Play is single-player, in English. Role-playing comes from motives, relationships, equipment and consequential choices. Leave character stats, dice, classes, levels and combat rounds for later.

### Screen and conversation

Explain the selected mode in How to Play. In Classic the author defines which actions work. Thinking tests how well the Game Master can judge a plan the author did not anticipate.

**Game Master identity.** In Classic a creator may name the narrator with `gameMasterName`. Use `gmVoice` for temperament. Answer greetings and personal questions in character, carry recent conversation forward and avoid repetitive introductions. Distinguish the storyteller from the player and characters in the room. Small talk with the narrator cannot earn progress. Talking to someone in the story can change what they know or do. Asking Moss privately about the bell may reveal a secret. Test a name, a follow-up, a request for a favor and then a real action, both with and without an authored name.

**Classic character dialogue.** When the player addresses a speaking character in the scene, let that character answer greetings and questions naturally. Carry the addressee through short follow-ups and indirect speech. Respect the world’s established limits on who can speak and what they know. Asking whether the ferryman wants a pear can elicit a reply while the player keeps it. Giving him the pear requires a successful transfer before he can accept it or open the way. A spoken message that is itself an authored action still needs its own ruling. Test conversation quality and unchanged state separately.

**Conversational continuity.** Use the last relevant exchange to understand a short follow-up. After mentioning a nearby quay, answer “Which way?” with a direction. Keep the player in place. “Then go there” authorizes a new attempt. When two meanings remain plausible, ask. Test the connection between replies as well as the resulting state. The current live briefing uses up to three exchanges, subject to space.

An adventure can choose a built-in visual theme. Let the game feel like opening a particular book. A cave story might have a brass lantern and blue mineral light. A mountain railway might have a vintage travel poster and a ticket. Carry that identity from the shelf into play, leaving most of the screen for the conversation.

Use a short optional theme name in adventure data. Supply art, typography and colors in the client. Never accept custom code, CSS, fonts or remote assets from a story. Provide a readable default when a theme is absent or unavailable. Keep help, input, keyboard navigation, focus, contrast and small-screen readability consistent. A theme change alone must preserve progress and have no effect on the Game Master's knowledge, game rules or narration.

Make the screen feel like the start of an expedition. Keep the player’s words and the story easy to read. Use original decorative details without giving a clue away. Make links and buttons recognizable by their shape and labels, even without color. Keep the opening short enough to invite the first command.

**Illustrated adventures.** In both Classic and Thinking, the author chooses whether an adventure uses [2D graphics](roadmap.md#step-9-illustrated-play). This choice applies to the whole adventure. Players cannot switch the graphics off. Keep illustrations separate from the visual theme.

An illustration can be the only place a player sees a clue. For example, a sketch in a notebook might show a pattern the player needs to recognize. Let the player inspect that sketch again without repeating the discovery. Keep undiscovered details private. If a required image fails to load, let the player retry without spending a move or losing progress.

**Connect the opening to the ending.** Players may never read the catalog. Include the public premise once at the top of the play transcript, separate from the location facts used on return visits. By the final decision the player should know what they are trying to do. The final reply should name the decisive act and show its consequence. The victory heading should make sense even when the last move was a pronoun. Test from a direct start, after an interruption and on reopening the finished game.

In *Telling the Bees*, establish that Tam died and the bees left without hearing the news. Once the knocks have their attention, the goal identifies the news. In that context “talk to them” can complete the ritual. A greeting or a different message cannot. The ending explains what the player told the bees and shows that they stayed.

- Offer a choice of adventure by title, premise, mode and approximate duration. Show saved games with location and last played time. Ask for a name with a default. Introduce the role, starting scene and immediate goal.
- Show a location heading, vivid short description, significant objects, nearby people and clues to obvious exits. Append the player's words and the response to a scrollable transcript. Lead with the consequence, usually in one to three sentences. Describe arrivals, shorten revisits and mention local changes without reprinting the whole room.
- Keep **Exits**, **Inventory** and **Objectives** visible beside the prompt. Show known blocked routes with their observed obstacle, useful item states, worn equipment and companions. Omit secret goals, unseen contents and hidden paths. On phones keep a compact summary visible with expandable sections above the keyboard.
- Provide high contrast, a visible focus indicator, selectable text, command history and announcements for screen readers. Avoid forced typing animations. Preserve drafts on error. Show when a turn is pending and prevent accidental duplicate sends.
- At victory or defeat, keep the final turn and transcript readable. Explain the outcome and reflect meaningful decisions and any score. Show **Back to home** and **Undo or play again**. Only expand the choices to undo, restore an autosave or replay when the player selects the second button. Returning home preserves the run. Record milestones once per run. A separate achievement collection can wait.

### Commands and time

Accept terse commands such as **N**, **I**, **X MAP** and **LOOK**, ordinary sentences, synonyms, minor typos, pronouns and quoted speech. Never require a particular verb when intent is clear.

| Intent | Behavior |
| --- | --- |
| Observe | Look, examine, search, listen, smell, read or ask a question. “Could I open it?” checks feasibility. “Open it” attempts the action. |
| Act | Move, enter, climb, take, drop, wear, give, put, unlock, light, combine, use, wait or try an adventure-specific action. **TAKE ALL** reports exceptions. |
| Talk | Address a character, ask, lie, negotiate, offer a trade, enlist help or answer a riddle in context. |
| Orient | **HELP** offers spoiler-free examples and distinguishes controls from a puzzle hint. **INVENTORY** (also **I** and **INV**), **EXITS**, **GOALS** and **JOURNAL** show known facts and discoveries. **HINT** is optional. |
| Manage | **SAVE**, **RESTORE**, **UNDO**, **RESTART** and **QUIT** work independently of the narrator. Confirm before discarding progress. “Restart the clock” acts on a clock. |

Ask before guessing among materially different targets, quantities or outcomes, especially when a mistake would destroy a useful object. Keep the question open for a short answer, cancellation or replacement command. From Step 3, attempt a short sequence in order. A method and its purpose can describe one experience. “Raise the page to the lamp and inspect the holes” should reveal what the light shows, even with ordinary typos. Check both parts and the actual light. A separate action like “and go east” still needs its own ruling.

Every resolved action advances one step, including examination and valid blocked attempts. Reading the reply, thinking, interface commands, asking for clarification, connection failures and closing the browser do not spend a step. Explain countdowns and their stakes. Avoid unwinnable random events, obligatory guesswork and quiet dead ends. An indispensable item must be recoverable, replaceable or lead to an explicit failure with a way back.

**“I return to the inn three days later.”** Allow a time skip only if the adventure defines days and permits waiting. Resolve events in order and pause at the first danger or decision. Otherwise offer to go to the inn now and wait for agreement. Neither mode lets a player assert that three days passed.

### Saves and recovery

These are website requirements. The Thinking terminal trials keep sessions in memory. The local Thinking browser trial stores private playtest sessions on the developer machine.

- Keep five named saves per guest and adventure version. Confirm replacement and restore. Save names stay out of the Game Master’s context. Restore begins a new branch with no undo into the discarded future.
- Autosave resolved turns for resume. Pin each run to its original adventure version. Restart creates a fresh run without overwriting named checkpoints.
- **UNDO** reverses one resolved player command, including all completed parts of a sequence, even if interrupted, any linked NPC actions and even death. An answer to a clarification belongs to the original request. Questions, hints and interface commands do not consume a separate undo. Restore their related knowledge and context with the checkpoint. Classic retains the last 40 meaningful commands. The Thinking target remains 20.
- **Example.** Go to the inn, persuade Pip to join by promising to help him regain his post, then follow the goose back to the square. Undo three times. The player was already back in the square, so checking location alone proves little. Verify the baker's travels, Pip's allegiance, the promise, the goose, the clock and the journal all return to their starting conditions. “Undo my last three moves” can use the same operation three times. If fewer are available, ask before rewinding.
- Classic offers the original starting point and named saves under Restore. Resume uses the latest saved run. Undo also works after an ending. Classic has no separate safe autosave.
- For Thinking, separately preserve the starting point and the last safe state before a dangerous encounter, irreversible choice or ending. Keep the safe point through a multi-turn failure. **Return to last safe autosave** is available from the menu and after defeat. **RESTORE** lists named and automatic saves by place and turn.
- Restore the clock, cast, inventory, knowledge, pending clarification, hints, quests, transcript, journal and memories together. The discarded future must have no influence. Recovery works without a live model.

## How we test the Game Master

Use scripted responses for deterministic tests and live calls for judgment. Try a direct command, three paraphrases, a question, a false claim, an unexpected but sound idea and a deliberately absurd attempt. Compare the resulting facts and player experience, allowing different wording. If low effort regularly misunderstands an intent, compare medium on the same cases before changing models or adding code.

**Current provider choice.** Use GPT-6.1 Terra as the current Classic live default. Keep Gemini explicitly selectable and local deterministic tests and previews free of provider calls. Evaluate Gemini and OpenAI through the same callable loop. Compare end-to-end time, cost, correct actions, transport failures, recovery and blind writing judgments separately. Tell players which provider receives their data. The backend selects it, keeps a single OpenAI key for development and production, and never switches silently. See [the provider trials](../build-plans/03e-engine-and-adventure-format/PROVIDERS.md).

**The goal is for the Game Master to write the entire in-world response.** This includes failure, success, discovery, dialogue and arrival in both modes. Classic constrains what can happen while still allowing expressive writing. In Classic the engine supplies verified facts, required wording and a fallback. In Thinking check whether the narration agrees with the notebook. The application owns the panel, controls and system errors. A permanent stock sentence before every AI response would limit the voice an author can create.

Preserve the same rules, visible facts and side effects across paths. Measure typical and slow turns, retries, cost per completed game, wrong actions and factual contradictions separately from enjoyment. In Classic, ask whether players could express a solution naturally and whether the voice suited the adventure. In Thinking, ask whether invention, follow-up and remembered consequences made their choices matter. Keep the richer path where players value it. Do not build a second language parser to save model calls.

**Diagnose before adding rules.** Replay a synthetic turn stage by stage. In Classic compare intent with the briefing, tool calls, checked results and actual reply. In Thinking compare the same intent with the module, the record before and after, and what the player heard. Use only consented, private examples for investigation and keep sensitive text out of operational logs. Reduce recurring errors to synthetic regression cases.

1. **Context.** Was the decisive fact present and clear? Try “The token is still in your hand.”
2. **Adventure.** Did the creator express the intended experience, challenge and limits? Check for contradictions.
3. **Tools.** Could the Game Master express the intended action and get an accurate result? An extra ring labeled blocked needs a better result.
4. **Model.** If the right context still yields poor judgment or writing, compare effort and a more capable model on the same failures and winning routes. Upgrade where the evidence justifies it. Keep model selection outside the adventure.
5. **Code.** Add a general check when a recurring failure reveals a real invariant. Never delay fixing illegal changes, secret exposure or broken recovery. Avoid encoding a model's favorite mistakes as dialogue filters.

## Building and releasing

Use the requested step as the scope. Later examples explain the destination. For each playable milestone, pair repeatable tests of winning, failure, retries and recovery with a newcomer playtest. Run paid trials within the approved limit. Record any outstanding human acceptance separately.

**Separate test games from catalog games.** In each [adventure directory](../../examples/README.md), keep development games under `examples/<mode>/` and games intended for release in the separate `ai-adventure-catalog/<mode>/` repository tree. Select games explicitly on the server. Public builds must exclude test definitions, including from direct starts by ID. A draft in the catalog folder still needs approval for release. Private imports remain separate.

**Every adventure becomes a regression test.** Each built-in game contributes a repeatable winning playthrough, important failed attempts and recovery cases to the offline suite. Run the full suite after every engine change. Replay player commands against the current adventure files and check the resulting state, visible clues and outcomes. Preserve exact puzzle text where required and allow the Game Master's wording to vary.

When rewriting an adventure, run its existing scenarios before and after the change. Carry useful cases forward as a short game grows into a longer one. Document intentional changes to expected behavior in the step's results. For example, when Thinking play arrives, rerun the Classic cave to verify that a persuasive speech still cannot open the vault.

**Compatibility starts with the first customer release.** Until then, change the adventure format and save structure freely. Rewrite the bundled adventures, examples, tests and guides together. Retire obsolete formats and code paths. Pre-release files and test saves need no migration support. If a test save becomes incompatible, tell the tester a fresh run is required. Resume, undo and version pinning must still work within the current format from the steps that introduce them.

At the first customer release, expected in Step 7, preserve sample files and saves as compatibility tests. Future releases must keep customer adventures playable and progress recoverable through compatible readers or tested migrations. This obligation starts whenever we actually ship to customers, even if the step numbers change.

### Privacy and access

- **Guest play.** Anyone can start immediately. Explain that clearing browser data or losing the device can cut off access to guest games. Optional Turn Zero sign-in lets players attach selected games and their private adventure files to an account without overwriting other games. Linked games can resume across devices. Signing out removes access on that browser, including through the former guest session.
- **AI processing.** Before first play, including built-in games, identify the selected provider and explain that it receives the player's words and relevant context such as scene facts, adventure text and recent dialogue. Keep credentials and unrelated saves out of model requests. Keep raw prompts and transcripts out of routine operational logs.
- **Private storage.** Before upload, explain what Turn Zero stores, how long private copies and saves are kept, and how to delete them. Advise against including secrets. Only the importing guest or linked account can list, load or delete a private copy and its saves, even with a direct link or ID. Confirm what deletion will remove. Imports never appear in public search or the catalog.

### Hosted play and abuse controls

The site owner pays for hosted play. No player API keys, paywall or regular daily turn quota. Limit automation, oversized requests, concurrent submissions and abusive retries. Account for shared networks. Monitor usage, errors and cost. Alert on unusual spending and let the owner pause AI calls. A blocked request spends no game turn. Preserve read access to saves and history, explain the interruption and allow a safe retry when play resumes.

Validate imports on the server. Check types, IDs, references, containment, initial states and goal targets. Flag likely unreachable rooms or missing clues as playtest warnings. Bound file size, nesting, loops and model context. Render text safely. Reject unsupported versions, external references and attempts to grant new permissions. The data-only format always rejects scripts. [Later security requirements](authoring.md#b5-security-requirements) govern any future format that carries an extension. A creator can give the board a voting rule or the narrator a sarcastic voice. An adventure cannot select the model, set the site's budget or invoke administrative tools. Test both a valid custom interaction and a rejected permission change.
