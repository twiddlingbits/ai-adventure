# Independent review of Classic readiness

Reviewer: Claude (Fable 5.2), 2026-12-19. This is an evaluation. I changed no product code, published game, dependency or author doc. I did not commit, push, deploy, call a paid service, open credentials or read private saves, transcripts or logs.

## In brief

**Can a person working with an AI create an enjoyable, reliable Classic adventure more easily than writing a game from scratch?** For the game itself, yes. For the work of getting there, not yet.

I wrote *Telling the Bees*, a three-location game with two solutions, a hidden exit, a recoverable mistake and a counted ritual, as 820 lines of JSON and no code. The engine enforced every rule I wrote. Undo was exact. Both solutions won. A late rule change loaded and won on the first run. Writing the same game from scratch would have meant building a parser, a world model, save and undo, and a Game Master harness.

The largest share of my authoring time went somewhere else: learning the habits of the offline test tool, which is a different interpreter from the one players get.

The three most important findings:

1. **The only tool an author can run is a different game from the one players get, and it reshapes the adventure file.** The offline runner takes the first object in the file whose name or alias appears in the command, and it picks the action before it looks at the target. It refuses without a reason. I invented aliases such as `try the new house` only to steer it. Those aliases are sent to the live Game Master. Nothing an author can run shows what the live Game Master receives.
2. **A draft that loads can be silently broken, and one rule lives in many places.** My first draft loaded on the first try and could not be played correctly. A discovery written in `fact` opened a new exit without telling the player why, because `fact` is never shown. One late rule change touched 10 places in the file. The validator checks the shape of the data and says nothing about whether the game can be finished.
3. **Every tool result re-sends the whole scene, so a legal order can outgrow the request.** With a local substitute for the model, a five-step order in my game grew the request from 16,400 to 38,630 characters. In a scene that passes the documented size check, the same order reached 58,744 characters and the sixth request, the one that narrates the result, was never sent. No progress was lost. The player got 3,203 characters of raw engine text.

The engine side of the boundary is in good shape. It stops an order at a blocked step, rejects calls after a stop, rejects a verb aimed at the wrong target and rejects a call that names a hidden exit. Those properties do not depend on the model behaving.

My recommendation is to fix the three items above before starting Adaptive. Each has a small fix. The [prioritized recommendation](#prioritized-recommendation) at the end has the full findings table.

## Checkout and method

| Item | Value |
| --- | --- |
| Branch | `codex/3e1-classic` |
| Commit at the start | `e2cfa04fb2ff5a2bc60a144e7a15c68cccaf8588` |
| Working tree at the start | Dirty. Five modified docs (`GAME_REQUIREMENTS.md`, `README.md`, `docs/architecture/README.md`, `docs/build-plans/README.md`, `docs/decisions/README.md`) and two untracked files (`CLAUDE-PROMPT.md`, `docs/decisions/012-route-conditions.md`). |
| Commit during Pass 1 | Another session committed `9642f5c0361d4286629e9914a4a280808f5966eb`. It changed eight documentation files. It changed nothing under `authoring/`, `engine/`, `backend/` or `scripts/`. |
| Working tree at the end | Dirty and still changing. Another session had uncommitted edits in 28 files when I last counted, among them `engine/format/adventure.ts`, `engine/core/game.ts`, `engine/index.ts`, `backend/ai/briefing.ts`, `backend/ai/callable.ts`, four test adventures and five author docs. I left all of it alone. |
| Files I created | This report and the folder [claude-review/](claude-review/). Nothing else. |
| Node | v24.18.0 |

**All evidence is pinned to `9642f5c`.** The working tree changed under me three times. The first was the commit above. The second, from about 15:50, was a set of uncommitted edits that renamed the briefing field `locationDescription` to `currentLocationFacts` and lengthened the system prompt from 10,036 to 10,700 characters. The third, at about 16:10, replaced the object fields `clue` and `fact` with a single `discovery` field in the validator and the engine. From then on my adventure does not load in the working tree. It loads at `9642f5c`.

At the end I exported `9642f5c` to a scratch folder and ran every script there. The regenerated outputs for Pass 1, the alias checks, the exchange traces and the hidden-ID traces were byte-for-byte identical to the saved ones. The request dump and the size test were written from that export. [REPRODUCE.md](claude-review/REPRODUCE.md) has the steps. Line numbers and figures in this report refer to `9642f5c`.

The `discovery` change goes in the direction of finding R3 and of the first rows of the naming table. I did not evaluate it. It was still in progress, and `FORMAT.md` had not been updated to match.

**What I knew beforehand.** Nothing about this repository. Before Pass 1 I had seen `AGENTS.md`, the git status and the review prompt. The Pass 1 reading list is in [PASS1-FINDINGS.md](claude-review/PASS1-FINDINGS.md), which I froze before opening the implementation.

**How to read the evidence.** I use three words throughout.

- **Observed** means I ran it and the output is saved in `claude-review/`.
- **Inferred** means I read the code or the data and reasoned from it without running that case.
- **Untested** means it concerns the live model, which I did not call.

The offline command interpreter is not the live Game Master. My model-exchange traces use the real `callable()` adapter with an injected local substitute that replays tool calls I wrote. They show what the engine and backend send and accept. They show nothing about what GPT-6.1 Terra would choose to do.

### Files beside this report

| File | What it is |
| --- | --- |
| [telling-the-bees.json](claude-review/telling-the-bees.json) | The adventure. |
| [telling-the-bees.draft1.json](claude-review/telling-the-bees.draft1.json) | The first draft, kept as evidence. It loads and does not play correctly. |
| [telling-the-bees.v2-crepe.json](claude-review/telling-the-bees.v2-crepe.json) | The late design change, produced by [late-change.mjs](claude-review/late-change.mjs). |
| [run-checks.sh](claude-review/run-checks.sh) and [observed-pass1.txt](claude-review/observed-pass1.txt) | Eighteen labelled sets of commands for the documented runner, and their output. |
| [make-mistakes.mjs](claude-review/make-mistakes.mjs), [mistakes/](claude-review/mistakes/) and [observed-mistakes.txt](claude-review/observed-mistakes.txt) | Fifteen broken copies, three corrected copies and the errors each produced. |
| [PASS1-FINDINGS.md](claude-review/PASS1-FINDINGS.md) | First findings, frozen before Pass 2. |
| [alias-check.sh](claude-review/alias-check.sh), [alias/](claude-review/alias/) and [observed-alias-check.txt](claude-review/observed-alias-check.txt) | Six runner checks of shared object words and shared verbs, one of them on a shipped game. |
| [trace-exchange.mjs](claude-review/trace-exchange.mjs) and [observed-exchange.txt](claude-review/observed-exchange.txt) | Model-exchange scenarios S1 to S8 with the local substitute. |
| [dump-request.mjs](claude-review/dump-request.mjs) and [observed-request.txt](claude-review/observed-request.txt) | One complete model request: system prompt, opening input and tool schemas. |
| [trace-body-cap.mjs](claude-review/trace-body-cap.mjs), [limits/bees-padded.json](claude-review/limits/bees-padded.json), [observed-body-cap.txt](claude-review/observed-body-cap.txt) | The request-size test. |
| [trace-hidden-id.mjs](claude-review/trace-hidden-id.mjs) and [observed-hidden-id.txt](claude-review/observed-hidden-id.txt) | Calls that name a hidden route or an ID the tool lists do not offer. |
| [observed-exchange-2.txt](claude-review/observed-exchange-2.txt) and [observed-request-2.txt](claude-review/observed-request-2.txt) | The exchange traces and the request dump as captured from the working tree at about 15:58, with the uncommitted prompt and briefing edits. Not reproducible. |
| [REPRODUCE.md](claude-review/REPRODUCE.md) | How to rerun everything against `9642f5c`. |

Every script runs from the root of a checkout or export of `9642f5c` with the command in its header comment.

## Pass 1. Writing a game from the guide alone

### The game

**Telling the Bees.** Old Tam Wray kept bees for sixty years and died in the night. Nobody told the bees, so they left. Find the swarm, bring it home and break the news the way the custom requires. The narrator is Mrs. Pell, a neighbour talking over the garden wall. The setting is unlike the guide's dunes, tram and cave.

| Requirement | How the game meets it |
| --- | --- |
| Three or four places | Kitchen, bee yard, orchard. |
| A clue to notice | Tam's almanac says to knock three times with the door key, then tell them at the straw hive. |
| One obstacle, two solutions | The swarm must be settled before it can be taken. Smoke it with the smoker lit at the kitchen stove, or lure it with lemon balm and the catching basket. Both set the same switch. |
| A visible blocked way | The orchard gate, bolted on the far side. |
| A discovery that changes what the player can do | Examining the straw hive reveals a badger gap in the hedge, a new exit. |
| A recoverable mistake | Housing the swarm in the new painted hive. The bees go in, nothing works, and the player must shake them out and rehouse them. |
| A wished-for action | Telling the bees in the player's own words, where a plain truth works and a euphemism does not. |

**The compromise.** The wished-for action is not expressible. The closest mechanism is the `answer` on a `switch` effect. It compares the player's words with up to 16 listed phrases after trimming, which is a password check. It also sits on `switch`, so the telling could not end the game as well. The smallest compromise I found: the engine checks the ritual (bees housed in the right hive, three knocks with the key) and the narrator performs the words. Any `tell` then wins, including a lie. Trace S6 shows this.

### Checks and results

All observed with the documented runner. Loading and winning are separate rows.

| Check | Expected | Observed |
| --- | --- | --- |
| README starter commands | Win, no win with a route north, win after return | All three as described. |
| First draft loads | Opening scene | Loaded on the first attempt. |
| First draft plays | Win by either solution | Did not play correctly. Two errors found only by playing. |
| Solution A, smoke, fresh start | Win | `"won": true` in 17 moves. |
| Solution B, balm, fresh start, late trip for the key | Win | `"won": true`. The return trip kept hive and counter state. |
| East through the gate before unbolting | Refused with a reason, exit stays listed | Refused. Exit shown as `(blocked)`. |
| Hedge gap before the discovery | Not offered | `Nothing happens.` Exit absent. |
| Take the swarm unsettled, then without a basket | Two different refusals | Both shown, in order. |
| Tell before housing, after two knocks, without the key | Refused, no win | Refused each time. `won` stayed false. |
| Repeat light, smoke, unbolt | Refused | Refused. A fourth knock gives the `after` text. |
| Wrong hive, then recovery | Unease, refusal, recovery, win | `"won": true`. |
| Ambiguous choice: `examine hive`, `examine new hive` | A question | No question. Both described the straw hive. |
| Undo a discovery, undo a transfer | Journal, exit and inventory revert | All reverted. |
| `knock hive three times`; `take key and take smoker` | Three knocks; two actions | Both worked. |
| Carrying the swarm through the gap | Refused both ways | Refused both ways. |
| Command after the win | Refused | `The game already ended`, exit code 1. |
| Hints, goals, journal | Three levels, current goal, recorded clues | All worked. |
| Hidden information | Gap absent until discovered | Absent from the scene, the exits and the unknown-command reply. |
| Opening briefing size, `--check-live` | Under 9,000 | 1,997 to 5,184 characters. The yard uses 58% of the limit in a three-location game. |

### Three ordinary author mistakes, and twelve more

| Mistake on a copy | Error | Did it lead to the fix? |
| --- | --- | --- |
| Trailing comma in a list | `Invalid JSON. Check quotes, commas and closing brackets.` | Partly. No line number in an 820-line file. |
| Route to `orchrad` | `locations.yard.routes.gap.to: unknown destination.` | Yes. |
| `{"held":"baskt"}` | `objects.swarm.take[1].if: expected a portable item.` | Partly. Right place, wrong diagnosis. |
| Detail `if` written as one object | `locations.yard.details[4].if: expected a list written as a JSON array.` | Yes. |
| Prerequisite `if` written as a list | `interactions.tell.requires[1].if: expected an object.` | Yes. |
| `otherwize`, `initalDescription` | `unknown field.` with the full path | Yes. |
| Forgot `portable` on the swarm | `hints.telling.if[0]: expected a portable item and a distinct container.` | No. It names a hint, not the object. |
| `known` on an object with no clue or fact | `objectives.when[4].if[0].known: expected an object clue, fact or discover interaction.` | Yes. |
| Interaction named `take` | `interactions.take: reserved action ID.` | Yes. |
| Unknown counter, duplicate ID, 520-character ending | Named the path and the rule | Yes. |
| Extra prerequisite that changes the puzzle | Loads, exit code 0 | The validator does not judge whether a game can be won. The guide says so. |

Corrected copies of three mistakes each replay the smoke solution to `"won": true`.

### One late design change

"The custom also needs black crepe tied on the hive." The change touched **10 places** in the file: the content version, a new object, a new interaction, one prerequisite on `tell`, the almanac clue, a split objective entry, a scene detail, two hint strings and the kitchen description. Every saved command list changed too. Three of the ten are the rule itself and one is the clue. Five restate the rule in prose for the goal line, the scenery and the hints. The old winning path then failed with the new refusal, and the new path won on the first run.

### Corrections to my Pass 1 notes

I left [PASS1-FINDINGS.md](claude-review/PASS1-FINDINGS.md) as written. Reading the code showed three places where it was wrong or incomplete.

- **F1 gave the wrong rule.** I wrote that `VERB ITEM in TARGET` never works offline. It does. `put swarm in straw hive` succeeds once the two hives share no word (alias check, section 3). The real causes are the two interpreter rules under [finding 1](#prioritized-recommendation).
- **`label` does appear.** It is the text of a numbered choice shown to the player. For a `store` action the engine appends ` with the <item>`, so my label reads `house the swarm in the straw hive with the swarm`.
- **`repeat: "stop"`** refuses later attempts with the fixed sentence `That has already happened.`

## Pass 2. Tracing causes

### 1. The author guide, audited in both directions

**Inaccurate or missing.** Lines are in `authoring/` at `9642f5c`.

| Where | Problem | Evidence |
| --- | --- | --- |
| `FORMAT.md:79` | "An optional `fact` carries a related observation forward." The player never reads a `fact`. It goes to the journal and to the model's `knownClues`. | Observed in draft 1. `engine/core/game.ts:766` builds the examination from `examination`, `status`, `cue` and contents. The shipped tram file repeats its token's `examination` sentence in `fact` word for word. |
| `FORMAT.md:140` | "An exact multiword action alias takes priority over a generic transfer." True only when no word in the phrase names two objects. The paragraph never states how the interpreter picks an object or an action. | Observed. `put the swarm in the straw hive`, listed as an alias and as an `implicit` phrase, answered `You cannot do that there.` |
| `FORMAT.md:142` | `label` is listed as "a short label" and never explained. | It is player-facing choice text, with the item appended for transfers (`engine/core/game.ts:610`). |
| `FORMAT.md:142` | `remote` is described as "a refusal when the target is out of reach". Missing: it shows in every location of the game, and only when the player does not name an object that is present. | Observed. `unbolt` gives the `remote` text. `unbolt gate` beside a different gate object gives `You cannot do that there.` |
| `FORMAT.md:152` | `advance`: "Supply the `event` before its count." Missing: the engine appends "once", "twice" or "N times" for this command only, `progress` is identical for every count below the limit, and `repeat: "stop"` is unexplained. | Observed. Knocks one and two both read `Iron raps on the hive stand once.` followed by the same sentence. |
| `FORMAT.md:78` | Does not say that an untouched object shows `initialDescription` and its first `status` together. | Observed. My smoker "sits cold on the hob. It is cold." |
| `FORMAT.md:99` and `:159` | "The offline interpreter chooses its actions from the opening scene" and "needs the two actions spelled out". | Observed. `take key and take smoker` and `light smoker and go south` each ran as one command. The limit applies only when the first action reveals the second. |
| `FORMAT.md:77` | "For a two-way obstruction, check the same fact at both ends." Covers the route. Says nothing about the object, which exists on one side only. | Observed. In the yard, `examine gate` and `open gate` found nothing until I added a second object. |
| `FORMAT.md:17-25` | The field table lists names with no meanings. The meaning of each field is in long paragraphs below. | `FORMAT.md:78` and `:79` are single bullets of 599 and 681 characters carrying nine or ten rules each. |
| `FORMAT.md:93`, `PRINCIPLES.md:79`, `README.md:79` | "receipt", "panel" and "briefing" are used before they are explained. "Receipt" is never explained. | Reading. |
| `FORMAT.md:105`, `:119` | *The Night Ferry* is cited as the example for route conditions and two fares. The guide never links its file. | The guide links only the starter, a recorded exchange from the tram and, on GitHub, the 15-object catalog game. `adventures/test/night-ferry/adventure.json` and its `commands.json` are in the repository. |
| `templates/starter.json` | The one complete example has one interaction. It shows no `requires` on a route, no `store`, `advance`, finishing interaction, `take` rule or hint. | A game that meets this review's brief needs all of them, assembled from fragments that use five different stories' IDs. |

**Supported and undocumented.** Observed in play: a `switch` on a portable object, a `store` target with no `container` policy, compound commands with `and` offline, and unknown verbs with a route alias treated as movement (`climb gate` tries to go east).

**Examples that fail or disagree with play.** None of the README or starter commands failed. One explanation in `TRAM.md` is incomplete: it says the `item` list "excludes west because an exit cannot be offered". The list does exclude routes. It includes every fixed object, none of which can be offered either. I did not check the three SVG diagrams against play beyond reading them.

**Replacement wording for the most consequential problems.**

`FORMAT.md:79`, the first three sentences:

> Put an exact inscription in `clue` on an object. Examining the object shows it after the `examination` text and records it in the journal. An optional `fact` is a journal note. The player does not read it during play. Examining the object records it, and a rule can then test it with `{"known":"<object id>"}`. Write the same information into `examination`. Otherwise a route or goal can change with no visible cause.

`FORMAT.md:140`, the whole paragraph:

> **Offline vocabulary.** The offline interpreter matches patterns. It is not the Game Master. It picks the action from the start of the command: an alias equal to the whole command, otherwise the first interaction in the file with an alias the command starts with. The object named later in the command does not change that choice. It picks the object by searching the command for every object name and alias, and takes the first match in file order. If two objects that can be in one place share a word such as `hive`, that word and every phrase containing it reach only the first. Give them names with no shared word and test `examine` on both. When nothing matches, the reply is `You cannot do that there.` or `Nothing happens.` with no reason, so check the object words first. Aliases are also sent to the live Game Master. Do not add one only to satisfy this interpreter.

`FORMAT.md:142`, after "a short label":

> `label` is what the player reads when the game offers this action as a numbered choice, such as "1. pay the ferryman". Write a short imperative phrase. Leave the item out of a transfer's label, because the engine adds " with the pear". `meaning` is read only by the Game Master. `remote` is shown in every location where the target is out of reach, so it must make sense anywhere.

`FORMAT.md:152`, the `advance` row:

> Name a counter with a positive limit. The engine writes `event`, then "once", "twice" or "3 times" for this command, then a full stop. Write `event` so that it reads correctly before each. `progress` follows every count below the limit, in the same words each time. `complete` follows when the limit is reached. After that, `repeat: "stop"` refuses with "That has already happened." and `repeat: "continue"` succeeds and shows `after`.

`FORMAT.md:78`, added after the second sentence:

> An untouched object shows its `initialDescription` and then its first matching `status`. Write them as two sentences that do not repeat each other.

### 2. The adventure format

**Where I repeated a decision.**

| Decision | Places it is written |
| --- | --- |
| "The bees must be in the straw hive before the ritual works" | `knock.requires`, `tell.requires`, two entries in `objectives.when`, one yard detail, one hint `if`. |
| "Housing the swarm" | Two interactions, `house` and `house-box`, identical except for the target and the success text. Each has its own aliases, `implicit` list, `missing` and `rejected` text. |
| "The gate is open" | The orchard gate object, a second yard-side object, a route `requires` at each end, and a detail in each location. |
| "Bees housed in either hive" | Two identical objective entries, because conditions have no OR. |
| The badger gap | `examination` for the player and `fact` for the journal and the `known` test. |

**Where the file leaks a solution.** Hidden routes are handled well. The gap is absent from the scene, the exits, the model's `routes` and the tool's `target` list until it is discovered, and a call that names it anyway is rejected (trace H1). Interactions are different. Every story action whose target is within reach is sent to the model with its `meaning`, `label` and `aliases` from the first visit. In the orchard that includes `lure`: "Rub crushed lemon balm into the catching basket and offer it to the swarm to settle it." The player cannot see it unless the model lets it slip, or a choice list shows the `label`. Whether the live model lets it slip is untested.

**What I had to simulate awkwardly.** A basket that holds a swarm became two inventory items joined by a `take` rule, and dropping the basket leaves `Swarm (in the basket)` in hand. A gate seen from two places became two objects. A mistake with a consequence became three interactions, because an effect cannot depend on state.

**What I abandoned.** See [ideas the format did not support](#ideas-the-format-did-not-support).

**Two unrelated genres.** Both are inferred from the format. I did not build them.

*A drawing-room mystery.* Question three suspects, catch a contradiction, accuse one. Each answer can be a `discover` interaction, and the contradiction can be two `known` tests on `action:` IDs. The structure resists from there. A verb takes no topic, so three suspects and five topics need fifteen interactions, and all fifteen IDs appear in the model's `verb` list for that room. A suspect cannot answer differently after a discovery without a second interaction, because effects are unconditional. A wrong accusation cannot end the game: as far as I could find, defeat exists only inside a `store` landing and the encounter. It is expressible up to about a dozen questions and awkward beyond.

*A numbers game.* Get a caravan across a desert with enough water, or buy low and sell high in a market. The format has counters that can be tested only as zero, partial or complete, one `supply` gauge, and a `cost` of 0 or 1. It has no comparison, no arithmetic, no second resource and no event on a clock. This genre is not expressible, and I think that is the right boundary for Classic. It belongs with the extensions in Appendix B of the requirements.

The format fits one genre well: exploration with locks, keys, clues and one-time events. That is a reasonable scope. It should say so in the guide's first page so an author knows before starting.

**General needs and puzzles unique to my game.**

| General, likely in most games | Unique to mine, or deliberately out of scope |
| --- | --- |
| One verb with several possible targets | Judging what the player says (Adaptive) |
| A discovery the player can read | A portable container |
| A barrier seen from both sides | The world acting unprompted: bees leaving again, a smoker going out |
| A result that depends on state | Resetting a counter when its premise is undone |
| An author's sentence for taking or dropping a particular thing | |
| OR in a condition | |
| Different text for each count of a repeated action | |

**What could be removed, combined or derived.**

| Today | Simpler | Kind |
| --- | --- | --- |
| `fact` repeating `examination` | `{"known":"<object>"}` is true once the object has been examined. `fact` stays as an optional shorter journal wording. | Derive |
| Interaction `aliases`, effect `implicit`, and the internal `exactAliases` and `implicitPhrases` | Optional, once offline steps can be given as verb, target and item. | Remove |
| One interaction per recipient | `target` as a list, with success text per target. | Combine |
| Top-level `counters` with only `id` and `limit` | `limit` inside the `advance` effect. The counter takes the interaction's ID. | Derive |
| `guidance`, `possibility`, `banter`, which `FORMAT.md:50-56` says the ordinary live path omits | Out of the author-facing field table. Still accepted in old files. | Remove from the guide |
| `clue`, `fact`, `cue`, `literal`, `observation` | Two ideas: exact words to quote, and a note for the journal. | Combine |
| `supply`, `encounter`, `quest`, `light`, `refill`, `divert`, `seat`, `touch` in the same tables as the core | A separate "optional mechanics" page. A new author meets locations, objects, conditions and five effects first. | Reorganize |

The requirements say to "retain specialized mechanics when they capture an important rule more clearly". I agree. My point is about where a new author meets them. Eight effect types and nine condition kinds arrive together, and some of them, such as `refill` and `divert`, serve one shipped game.

**Before and after: one verb, two targets.** Today, from my file:

```json
{ "id": "house", "label": "house the swarm in the straw hive", "target": "hive",
  "aliases": ["house", "pour", "tip", "house the bees", "bring them home"],
  "meaning": "Tip the carried swarm into the old straw hive.", "requires": [],
  "effect": { "type": "store", "item": "swarm",
    "implicit": ["house", "house the bees", "bring them home"],
    "missing": "You have no bees to give it.",
    "rejected": "The straw hive is for bees and nothing else.",
    "success": "You tip the basket against the straw doorway. The bees pour in like dark water going home." } },
{ "id": "house-box", "label": "house the swarm in the painted hive", "target": "box",
  "aliases": ["rehouse", "try the new house", "use the new house"],
  "meaning": "Tip the carried swarm into the new painted hive.", "requires": [],
  "effect": { "type": "store", "item": "swarm",
    "implicit": ["rehouse", "try the new house", "use the new house"],
    "missing": "You have no bees to give it.",
    "rejected": "The painted hive is for bees and nothing else.",
    "success": "The bees go in, slowly. They walk about inside the painted box like guests in a stranger's parlour. The hum is thin and unconvinced." } }
```

A sketch of the same rule with a list of targets:

```json
{ "id": "house", "label": "house the swarm", "target": ["hive", "box"],
  "meaning": "Tip the carried swarm into a hive.", "requires": [],
  "effect": { "type": "store", "item": "swarm",
    "missing": "You have no bees to give it.",
    "rejected": "A hive is for bees and nothing else.",
    "success": {
      "hive": "You tip the basket against the straw doorway. The bees pour in like dark water going home.",
      "box": "The bees go in, slowly. They walk about inside the painted box like guests in a stranger's parlour. The hum is thin and unconvinced." } } }
```

The rules that depend on where the swarm went are unchanged, because `{"inside":"swarm","container":"box"}` already asks that question. The model sees one verb and two targets, so "put the swarm in the hive" becomes the engine's existing "which one?" question in place of a verb the model has to pick correctly. The aliases written for the offline interpreter are gone.

This is a sketch. To test it, rewrite the two `store` interactions in Toll Bridge and the four alias-sharing interactions in The Hollow That Answers this way. If each pair also differs in its `requires`, the list saves nothing and should be dropped.

### 3. The model exchange

Everything in this section was observed with the local substitute unless marked. The complete request is in [observed-request.txt](claude-review/observed-request.txt).

**What I traced.**

| Scenario | The substitute's calls | What the engine and backend did |
| --- | --- | --- |
| S1 valid compound order: smoke, take, unbolt, go west | Four `attempt_action` calls in order | All four accepted. The `verb` and `target` lists were rebuilt on arrival in the yard. Recorded as one `sequence` event. |
| S2a blocked first step: "Go through the gate and look for the bees" | `move east` | `outcome: blocked`, `stop: "blocked"`, `remaining.actions: 0`. The next request carried no tools. |
| S2b the same, substitute ignores the stop | `move east`, then `examine hive` | The second call was rejected. The player read the engine's blocked text. State unchanged. |
| S2c wrong order: "Go west through the gate, then unbolt it" | `unbolt`, then `move west` | **Both accepted.** The engine cannot know which the player asked for first. |
| S3a ambiguous target: "Put the swarm in the hive" | `game_control clarify` with two options | The player read "Which do you want to try first? 1. house the swarm in the straw hive with the swarm · 2. house the swarm in the painted hive with the swarm". Answering "2" was resolved by the engine and narrated through a second, separate prompt. |
| S3b verb and target that do not belong together | `house` aimed at `box` | `no_action`: "That action does not apply to the chosen target. Nothing changed in this step." State unchanged. |
| S4 follow-up questions | No call | Answered in prose. No state change. `recent` carried the last three exchanges. |
| S5a unsupported creative attempt, prose | No call | No state change. |
| S5b the same, remote verb with a `description` | `unbolt` with no target | `blocked`, with the author's `remote` text. |
| S5c the same, nearest verb and a local object | `unbolt` aimed at `bars` | `no_action` with the generic sentence. The author's `remote` text was not used. |
| S6 the wished-for action, as a lie | `tell hive` | Won. The engine has no way to weigh the words. |
| S7 draft 1, discovery only in `fact` | `examine hive` | `observations` held only the plain description. The gap appeared as a new label in `exits` under `facts.changed`, and the sentence went into `knownClues` inside the briefing. Whether a model would connect them and tell the player is untested. |
| S8 two separate knocks | `knock` count 1, twice | Two identical results. The briefing did not change after either knock. |
| B1 five-step order in a padded scene | Five calls | All five applied. The sixth request was never sent. See below. |
| H1 the hidden route named by its ID before discovery | `move` to `gap` | Rejected as `not_offered`. State unchanged. The whole turn failed. |
| H2 to H4 an invented object, a verb not offered here, an object in another location | `take stick`, `knock hive` in the kitchen, `take basket` in the kitchen | Each rejected the same way. The diagnostic names the stage, tool, field and reason and holds no player text. |

**Hidden things stay hidden, at the price of the turn.** The tool schemas are sent with `strict: false`, so the lists advise the model and do not bind it. The engine is what protects the hidden gap (H1). When a call names anything off the list, the turn throws `InvalidProposal`. From `backend/game.ts:283` the player would then read "The Game Master's reply could not be understood. Nothing changed. Try again." I did not run that path. How often the live model names an unlisted ID is untested.

**Can the model tell a possible action from a successful one?** In structure, yes. `preconditionsMet` in the briefing says whether an action is generally available. `outcome` in the tool result says what happened. The prompt says "Only the tool result confirms success." A false `preconditionsMet` carries no reason, so the model has to make the call to learn why. That costs one request and keeps unmet prerequisites private. It is a good trade and should stay.

**Can it preserve order?** The engine cannot enforce it (S2c). The prompt is explicit: "Keep explicit order even if it makes the plan fail." Whether the live model follows that is untested by me, and only live evaluation can answer it.

**Does it know when to stop?** Yes, and this does not rest on obedience. `stop` is `blocked`, `finished` or `limit`. The backend withdraws the tools from the next request (S2a) and the engine rejects a call that arrives anyway (S2b).

**The request grows with every step.** `feedback()` at `backend/ai/callable.ts:156` puts the complete briefing into every tool result.

The same five-step order, measured in characters per request ([observed-body-cap.txt](claude-review/observed-body-cap.txt)):

| | Request 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| My game as written | 16,400 | 20,572 | 24,972 | 29,194 | 36,544 | 38,630 |
| The same, if only the newest tool result kept its briefing | 16,400 | 20,572 | 21,437 | 22,112 | 26,013 | 22,767 |
| Yard and orchard padded with ordinary scenery | 20,682 | 29,136 | 37,818 | 46,322 | 58,744 | Not sent |
| The same, if only the newest tool result kept its briefing | 20,682 | 29,136 | 30,001 | 30,676 | 35,367 | Not measured |

The second and fourth rows are computed from the captured requests. They are not a second implementation.

In trace S1 the four tool results without their briefings are 400, 587, 522 and 881 characters. Each briefing that rides along is 4,000 to 7,000. By request 5 the conversation holds five copies of the scene, four of them out of date.

For the padded rows I added always-visible scenery to the yard and orchard until their largest opening briefings measured 7,365 and 7,726 characters. `--check-live` reported `Live opening checks passed for 17 states.` The five-step order then reached 58,744 characters at request 5. Request 6 would have passed the 60,000-character cap at `callable.ts:189` and was not sent. All five actions were applied. The player read a 3,203-character concatenation of engine text that includes the whole yard description. The `diagnose` callback received nothing. I found no existing test that mentions the cap.

**Fields, one by one.**

| Field | Assessment |
| --- | --- |
| `locationDescription`, renamed `currentLocationFacts` in the uncommitted edit | Clear. The new name says which source wins. |
| `worldPremise`, `voice`, `gameMasterName`, `objective`, `locationVisitCount`, `knownClues` | Clear. |
| `mode` | Redundant. The prompt already says "Classic". |
| `carrying`, `inventoryComplete`, `objects[].held` | Redundant. Three fields for one fact. |
| `exits` and `routes` | Redundant, and they need a prompt sentence to tell them apart. `exits` marks a block with "(blocked)" in a label. `routes` marks it with `blockedReason`. |
| `objects[].aliases`, `routes[].aliases` | Reasonable. They are ordinary synonyms. |
| `storyActions[].aliases` | Misleading. Authors tune these for the offline interpreter. Mine include `try the new house` and `open` for `unbolt`. The uncommitted prompt edit tells the model to "match the player's intent to meaning and aliases" ([observed-request-2.txt](claude-review/observed-request-2.txt)). |
| `storyActions[].label` | Unclear beside `meaning`. It is player-facing text that the model does not need. |
| `storyActions[].meaning` | Too revealing for solution actions, as described above. |
| `storyActions[].meaning: "No target here."` with `label` set to the ID | Contradictory. An out-of-reach action looks like an action with an odd meaning. The real refusal sits in `remoteRefusalsWithoutCall`, a separate top-level map. |
| `preconditionsMet` | Clear with its prompt sentence. Keep. |
| `remoteRefusalsWithoutCall` | Unclear. The name encodes a policy. An `outOfReach` text on the action's own entry would say the same thing in one place. |
| `focusObjectId: null`, `pendingChoices: []`, `warningsShownAfterReply: []` | Sent when empty. |
| Tool result `outcome`, `observations`, `remaining`, `stop` | Clear. |
| Tool result `facts.unchanged` | Redundant. It repeats location, inventory, objective and `won` on every step. |
| Tool result `facts.changed` | Unclear format. Some entries read `objective: "a" → "b"`. Others give only the new value: `exits: [...]`. A discovery held in `fact` adds nothing here. |
| Tool result `briefing` | Stale once the next result arrives, and the main cost. |
| `attempt_action.item` | Offers every object, fixed ones included. In the yard: `hive`, `box`, `bars`. |
| `attempt_action.destination` | Offers held and fixed objects alike. |
| `attempt_action.description` | Unclear name for "the player's unmatched words". |
| `game_control.options` | Repeats the whole `attempt_action` schema: 1,485 of the 3,243 characters of tool definitions. |
| Missing | The running count of a counter. After two knocks nothing in the briefing differs from before the first. The model can answer "how many times have I knocked?" only from the last three exchanges. |

**The system prompt.** 10,036 characters in about 157 sentences, with "never" 22 times. The uncommitted edit adds 664 more. It always carries rules for beats, typed answers, darkness, drop methods and running costs, including for a game like mine that has none of them. Many sentences read as fixes for a single past failure: "Lending is different from dropping", "For 'tap and tap' request count 1". I cannot judge from reading whether each still earns its place. That needs the live evaluation set.

**The smallest improvement.** Keep the briefing only in the newest tool result. When a new result is appended, drop `briefing` from the one before it. Each request then holds the opening scene, the current scene and a few hundred characters per earlier step, whatever the number of steps. The table above shows the effect: the padded order peaks near 35,000 characters in place of 58,744, and nothing out of date remains for the model to ignore.

I also measured the alternative of sending only the top-level fields that changed. It saves less. In S1 the changed fields came to 2,043, 1,491, 1,716 and 4,010 characters, because one changed sentence resends the whole scene text and one changed status resends the whole object list.

**A test that would disprove it.** Run the existing compound-order cases in `scripts/tool-cases.mjs` live, with and without the earlier briefings. If dropping them produces more calls with a stale or wrong ID, the model is using the repetition and the right fix is a lower opening limit instead. This needs a budgeted live run that I did not make.

**A second small improvement.** Filter `item` to portable objects, and when a story action with a `remote` text is called while its target is out of reach, return that text whatever target was supplied (S5c).

### 4. The author, model, engine and backend boundary

**Checks that protect a real invariant. Keep them.**

| Check | What it protects |
| --- | --- |
| The engine validates every call against current state: reach, visibility, prerequisites, verb and target together | The model cannot grant progress. S3b and S5c changed nothing. |
| Tool lists rebuilt from the current scene, with hidden routes absent | The model cannot name what the player has not found. |
| `stop` enforced by withdrawing tools and rejecting late calls | A blocked order stops even if the model does not. |
| One call per response, parallel calls rejected | Order and stopping keep their meaning. |
| Five actions, six requests, 25 seconds | Bounded spend and latency per turn. |
| Closed field lists, length caps and ID rules in the validator | An adventure is untrusted data (decision 005). A typo is an error, never a silent no-op. |
| Undo restores the whole state | Observed offline for a discovery, the exit it opened, the journal and a transfer. I did not undo a multi-step live order. |
| Engine text when narration fails | B1 lost the telling and kept the game. |

**Complexity that could be deleted.**

| What | Why it can go | Simpler alternative |
| --- | --- | --- |
| The English pattern matcher as the author's test driver: `engine/gm/scripted.ts`, 385 lines, plus `exactAliases` and `implicitPhrases` in the briefing contract and `implicit` in the format | It tests vocabulary that no player will use, and its needs leak into the adventure file and from there into the model's briefing. | Let `try-adventure.mjs` accept a step as verb, target and item, the same arguments `attempt_action` takes. Keep the phrase matcher as a convenience on top. |
| The second narration prompt in `backend/ai/gemini.ts`, used when the engine resolves a numbered choice (S3a) | Two prompts describe one Game Master and can drift apart. | Feed the chosen option into the same tool loop, or show the engine's own text for a numbered choice. Inferred from one trace. I did not map every caller. |
| Duplicate facts in the briefing and tool results | Listed in the field table. | One representation each. |
| The 60,000-character cut | It fails silently at the end of the longest and most expensive turns. | Make it unreachable by keeping one current briefing per request, and count the growth in `--check-live`. |
| Prompt paragraphs for mechanisms the adventure does not use | `declarations()` already includes `count`, `beats` and `answer` only when an action uses them. | Apply the same switches to the matching prompt paragraphs. |

I looked for a simpler alternative before each proposal. None of the items above adds a tool or a concept to Classic. The target list in section 2 changes one field's type. Ideas that need a new concept are in the [Adaptive list](#ideas-for-adaptive-kept-separate).

## Are the JSON field names clear and logical?

Most are. While I was writing, an uncommitted change merged object `clue` and `fact` into one `discovery` field with `verbatim: true` for exact words. If it lands, the first two rows below are settled. `requires` with `otherwise`, `held`, `near`, `known`, `not`, `startingLocation`, `portable`, `examination`, `details`, `routes` and the hint levels `nudge`, `clue` and `solution` all meant what I expected on first reading. The names below cost me time or a wrong guess.

**Unclear on first reading.**

| Name | What it turned out to mean | A clearer name |
| --- | --- | --- |
| `clue` (object) | Exact words quoted when the object is examined | `inscription`, or `literal` to match the `discover` effect |
| `fact` | A journal note that is never displayed | `journalNote` |
| `cue` | A line that draws attention once | `firstNotice` |
| `label` (interaction) | The player-facing text of a numbered choice | `choiceText` |
| `meaning` | The description of the action that the Game Master reads | `gmDescription` |
| `aliases` (interaction) | Phrases for the offline interpreter, also sent to the model | `phrases`, or optional |
| `implicit` | Offline phrases that may leave the item unnamed | Delete with the structured runner, otherwise `phrasesWithoutItem` |
| `remote` | The refusal shown when the target is out of reach | `outOfReach` |
| `approach` | A description of the ways out of a location | `waysOut` |
| `departed` | Scenery shown after the game is won | `afterEnding` |
| `objectives.when` | An ordered list of goal lines, first match wins | `objectives.stages` |
| `inventory` (object) | A note in parentheses while the object is carried | `carriedNote` |
| `take` (object) | The requirements for picking the object up | `takeRequires` |
| `light` (object) | Conditions under which the object gives light | `givesLightIf` |
| `repeat` with `after` | What happens once a counter is complete | `whenComplete: "refuse"` or `"repeat"` |
| `event` | In `requires`, a noise on failure. In `advance`, the start of the success sentence. | Two names |
| `possibility`, `banter` | Not used in ordinary live play | Leave out of the guide's table |

**Inconsistent.**

| Inconsistency | Suggestion |
| --- | --- |
| `if` is a list in details, routes, hints and objectives, and a single object in `requires` and `take`. Two of my fifteen deliberate mistakes were this one. | Accept a list everywhere. |
| On an object, `inside` names the container. In a condition, `inside` names the item and `container` names the container. | `{"item":"swarm","inside":"hive"}`, so that `inside` always names a container. |
| `stored` takes an interaction ID. Every other condition takes an object or a counter. | Take the recipient object's ID. |
| `switch` is an object field, an effect type and, as `switched`, a condition. In my game it means lit, open, settled and paid. | Keep it for devices. Say in the guide that it is the general yes-or-no fact about an object. A neutral name such as `flag` would fit better if a rename ever becomes cheap. |
| `clue` and `fact` on objects mirror `literal` and `observation` on `discover` under different names. | One pair of names. |
| Hint level `clue` and object `clue` are different things. | Rename one. |

Renames have a cost in shipped files and saved games. The first four in the first table are the ones I would change, because each caused a wrong first draft or an unanswered question.

## Friction in the docs, as I used them

In the order I met it.

1. **The README is a good start.** The three starter commands behave exactly as described, and "All three commands can exit successfully, so check the final scene" saved me from trusting the exit code.
2. **`FORMAT.md` is a reference written as prose.** I searched it repeatedly for what one field does and found the answer mid-paragraph. A row per field with meaning, type and "who reads it" would have answered most of my guesses.
3. **Every fragment uses a different story.** Ferry, radio, mule, archivist, plaque, bridge, keypad. I had to transplant each into my own IDs with nothing complete to check against.
4. **The guide says the offline interpreter is limited and never says how.** I learned its rules by trial. This cost me more time than any other single thing.
5. **Two refusals cover every cause.** `You cannot do that there.` and `Nothing happens.` stood for a target out of reach, an unknown verb, a shadowed object, a hidden exit and a mistyped item.
6. **`TRAM.md` is the best page in the guide.** A recorded exchange with the briefing, the tool call and the reply explains the live loop better than any description. An author cannot produce that view for their own draft. My [dump-request.mjs](claude-review/dump-request.mjs) does it in forty lines.
7. **`PRINCIPLES.md` gives sound design advice with tests that mostly need the live Game Master.** An author with only the offline runner cannot carry them out.
8. **`--check-live` reports sizes with nothing to compare them to.** I could not tell whether 5,184 of 9,000 was comfortable. It turned out the opening figure is the wrong one to watch.
9. **Syntax errors.** A missing or extra comma in a list has no line number.
10. **Nothing says what the format is for.** The guide never states which kinds of game fit and which do not.

## Ideas the format did not support

| Idea | What I did instead |
| --- | --- |
| Judging what the player says to the bees: a plain truth works, a euphemism does not | The engine checks the ritual. Any telling wins. |
| A basket that holds the swarm | Two inventory items joined by a `take` rule. Dropping the basket leaves the swarm "in the basket" in hand. |
| Shaking the branch with no basket scatters the swarm. Too much smoke drives it off. | Dropped. An effect cannot depend on state, and an interaction has one effect. |
| Untold bees leave again. A lit smoker goes out. | Dropped. The world does not act without the player. |
| One gate seen from both sides | A second object on the yard side with its own conditional status. |
| A different line for the first, second and third knock | One `progress` line for both, with "once" added by the engine. |
| My own sentence for taking the swarm | `You take the swarm.` The built-in sentences cannot be changed. Dropping something in an orchard puts it "onto the floor". |
| Resetting the knocks if the bees are moved again | Dropped. A counter only goes up. |
| "Bees housed in either hive" as one condition | Two identical entries. |

## Making the architecture cleaner and simpler

The engine and its boundary with the model are already simple in the right way. The complexity that can go sits around them: a second interpreter, a second prompt, duplicated facts, and a format that asks the author to state one thing several times.

**Does the format describe AI text adventures flexibly?** It describes one kind well: exploration with locks, keys, clues and one-time events. Inside that kind it is expressive enough. Two solutions, a hidden route, a counted ritual and a recoverable mistake all fit without code. Outside it, the format has no numbers to compare, no clock, and no character who can change. That is a sound limit for Classic as long as the guide states it.

**Is it easy for an AI to author with?** Producing the JSON is easy. The validator's closed field lists and path-based errors suit an assistant well, and 11 of my 15 deliberate mistakes were corrected from the message alone. Knowing whether the game works is the hard part. The assistant's only instrument is the offline runner, and it answers a different question from the one that matters.

**Does the engine implement the game well?** Yes. Every rule I wrote held under every sequence I tried, including out-of-order calls, calls after a stop and calls naming things that were not offered. State never changed when it should not have.

Six simplifications, most valuable first. Each is detailed in the sections above.

1. **One action vocabulary for every driver.** Tests, the author's runner, numbered choices and the live model can all speak verb, target, item and count. English phrase matching becomes an optional layer in `scripts/`, outside the engine's contract. This removes `implicit`, `exactAliases` and `implicitPhrases` and makes interaction `aliases` optional.
2. **One current scene per request.** Keep the briefing in the newest tool result only.
3. **One copy of each fact for the model.** One of `carrying` and `held`. One of `exits` and `routes`. An out-of-reach refusal on the action's own entry.
4. **One place for each rule in the file.** A list of targets on one interaction. An object that counts as known once examined.
5. **One prompt.** Route a numbered choice through the same loop as everything else.
6. **A small core and a separate page of optional mechanics** in the guide, so a new author reads five effects before eight.

One addition would repay its cost once item 1 exists. The engine already lists the actions available in any state. A search over those lists can prove that a win is reachable and report the interactions that can never fire. For games of this size the search is small. It would turn "loads" into "can be finished", which is the check my first draft needed. This is a new tool, so I list it apart from the simplifications. I have not built it.

## Prioritized recommendation

### The three findings

**1. Give the author a test tool that drives the real rules and shows the real briefing.**

Observed, in [observed-alias-check.txt](claude-review/observed-alias-check.txt). In the yard, `examine new hive` and `examine painted hive` both described the straw hive and triggered its discovery. No question was asked and nothing warned me at load time. Only `examine box` reached the painted one. On a copy where both transfers share the verb `put` and the two hives share no word, `put swarm in straw hive` worked and `put swarm in painted box` answered `You cannot do that there.`

This is not peculiar to my game. In The Hollow That Answers the vault holds a `Stone slab` and a sunstone with the alias `stone`. `take stone slab` answered `You take the sunstone.`

Cause, from the code. `namedObjects()` at `engine/gm/scripted.ts:40` returns every object whose name or alias appears in the command, in file order, and line 153 takes the first. Lines 134 to 141 choose the interaction from the first words of the command before any object is considered. A wrong target falls through to `You cannot do that there.` at `engine/core/game.ts:997`.

Why it matters most. This is the only loop the guide gives an author. Once it shows the wrong object without saying so, every other result is in doubt. To get a passing run I renamed aliases and added phrases that describe nothing in my game. Those strings are then sent to the live Game Master as `aliases`. The test tool is shaping the data the real interpreter reads.

Smallest fixes, in order:

- Prefer the longest matching name or alias. When two reachable objects still tie, ask "Which do you mean?" through the engine's existing choice.
- Among interactions whose alias matches, prefer the one whose target the player named.
- Warn at load time when two objects that can share a location share a word, or two interactions share an alias.
- Let the runner take a step as `verb target item`, the same arguments the model sends. Then `implicit` can go and interaction `aliases` become optional.
- Add a flag that prints the briefing and tool lists for the final state. `dump-request.mjs` shows it is forty lines.

**2. Make a silent discovery visible, and reduce the places one rule is written.**

Observed. Draft 1 loaded first time. Examining the hive printed its description, and a new exit appeared with no sentence about a gap. With the local substitute (S7), the tool result's `observations` held only the description. The model would have to notice a new exit label and a new entry in `knownClues` and decide to mention them.

Cause. `examine()` at `engine/core/game.ts:766` never shows `fact`. The guide's one sentence about it suggests otherwise.

Smallest fixes: the replacement wording in section 1 today. Then either show a `fact` with the first examination that records it, or let `known` on an object mean "examined" so that `fact` is optional. The uncommitted `discovery` change passes the text to the result as an observation, which is the first of these. For repetition, try the target list from section 2 against two shipped games before adopting it.

**3. Keep one current scene in each request.**

Observed with the substitute: the table of request sizes in section 3. Inferred: stale copies of the scene are a risk to accuracy as well as a cost. Untested: how the live model behaves with either form.

Smallest fix: keep `briefing` only in the newest tool result. Add opening size plus five steps of growth to `--check-live`. Add a test that five accepted actions in a large scene still get their narration.

### Findings table

Severity: **High** blocks or misleads an author or loses the telling of a turn. **Medium** costs time or quality. **Low** is polish. All reproductions run from the root of a checkout or export of `9642f5c`. "Runner" means `node scripts/try-adventure.mjs docs/build-plans/03e1-classic-readiness/claude-review/telling-the-bees.json` followed by the quoted commands.

| ID | Sev. | Finding | Evidence | Reproduction | Impact | Smallest fix | Regression check |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | High | Offline, a word shared by two objects reaches the first in the file. For `take` it reaches the first portable one. No question, no warning. | Observed in my game and in a shipped game, [observed-alias-check.txt](claude-review/observed-alias-check.txt) sections 1 and 6. `scripted.ts:40`, `:153`. | `bash docs/build-plans/03e1-classic-readiness/claude-review/alias-check.sh` | Author cannot test the second object and stops trusting the runner. In the shipped game, asking for the slab takes the treasure. | Longest match, then ask. Load-time warning. | Engine test: two co-located objects sharing a word. The fuller name reaches the second. The bare word asks. |
| R2 | High | Offline, the action is chosen before the target, so two interactions that share a verb cannot both be reached. The refusal has no reason. | Observed, the same file, sections 2 to 5. `scripted.ts:134-141`, `game.ts:997`. | As R1. | Authors invent aliases for the tool. Those go to the live model. | Prefer the interaction whose target was named. Accept structured steps. | Engine test: two `store` interactions sharing an alias. Each target reaches its own. |
| R3 | High | `fact` is never shown to the player. The guide implies it is. | Observed in draft 1 and trace S7. `game.ts:766`. `FORMAT.md:79`. | Runner on `telling-the-bees.draft1.json`: `south` `"examine straw hive"` | A route or goal changes with no visible cause. The file loads. | Replacement wording. Then show the fact on first discovery, or make `known` mean examined. | Test: examining an object whose `fact` gates a route yields an observation containing that information. |
| R4 | High | A five-step order in a scene that passes `--check-live` exceeds the 60,000-character cap. The narration request is not sent. | Observed with the substitute, [observed-body-cap.txt](claude-review/observed-body-cap.txt). `callable.ts:156`, `:189`. | `node docs/build-plans/03e1-classic-readiness/claude-review/trace-body-cap.mjs 7 12` | Player reads 3,203 characters of raw engine text at the end of the longest turns. No diagnostic. Largest input cost per turn. | Keep `briefing` only in the newest tool result. | Test: five accepted actions with a 7,700-character opening. The final request is sent and is under the cap. |
| R5 | Med. | `--check-live` measures only the opening, so it cannot warn about R4. | Observed. 17 states passed. | As R4, then the runner with `--check-live` on `limits/bees-padded.json`. | "Scene too large" is reported as fine. | Report opening plus five times the per-step growth. | Runner test on the padded file expects a warning. |
| R6 | Med. | Aliases written for the offline interpreter are sent to the live model, and an uncommitted prompt edit tells it to match them. | Observed, [observed-request.txt](claude-review/observed-request.txt) and [observed-request-2.txt](claude-review/observed-request-2.txt). Effect on the live model untested. | `node docs/build-plans/03e1-classic-readiness/claude-review/dump-request.mjs` | Misleading hints to the model, such as `open` for `unbolt` and `try the new house`. | Stop sending interaction aliases, or make them optional once R2 is fixed. | Live comparison on the paraphrase cases with and without aliases. |
| R7 | Med. | Solution actions reach the model with full `meaning` and `label` before the player has discovered them. | Observed in the briefing. Whether the model leaks is untested. | As R6. See `lure` and `tell`. | Possible spoiler in conversation. A choice list prints `label` to the player. | Guide: write `meaning` as the physical act with no purpose. Consider withholding actions until a `known` condition holds. | Live case: "what should I do?" in the orchard must not mention balm or smoke before the almanac is read. |
| R8 | Med. | An out-of-reach action called with a local object returns a generic `no_action`. The author's `remote` text is unused. | Observed, trace S5c. `engine/index.ts:279`. | `trace-exchange.mjs`, scenario S5c. | Player loses the author's explanation. | Return `remote` whenever the action's own target is out of reach. | Callable test: remote verb with a mismatched local target returns the `remote` text. |
| R9 | Med. | A barrier is an object on one side only. | Observed in Pass 1. `GAME_REQUIREMENTS.md:504` says "Both faces of a door share one state." | Runner on `telling-the-bees.draft1.json`, which has no yard-side object: `south` `"examine gate"` | Player stands at a described gate and cannot examine it. | Document the two-object pattern now. Decide later whether an object may be present in two locations. | Authoring test: the starter gate can be examined from both sides. |
| R10 | Med. | Validation errors that point away from the cause. | Observed, [observed-mistakes.txt](claude-review/observed-mistakes.txt), m03 and m08. `adventure.ts:331`, `:345`. | Runner on `mistakes/m08-not-portable.json` and `mistakes/m03-condition-typo.json`. | Author edits the wrong place. | Check that the ID exists first. When a condition needs a portable item, name the object and the missing `portable`. | `author-errors.test.ts`: both cases name the object. |
| R11 | Med. | A JSON syntax error inside a list has no line number. | Observed, m01. `try-adventure.mjs:10-23` relies on a position that V8 omits for this error. | Runner on `mistakes/m01-trailing-comma.json`. | A search through 800 lines. | When the parser gives no position, scan for a comma before `]` or `}` and report its line. | Authoring test: a trailing comma in a list reports a line. |
| R12 | Med. | One rule is written in up to six places. A late change touched ten. No OR. | Observed, [late-change.mjs](claude-review/late-change.mjs). | `node docs/build-plans/03e1-classic-readiness/claude-review/late-change.mjs` | Prose and rules drift apart with nothing to catch it. | Target list (section 2). `any` for OR. Both after a trial on shipped games. | Rewrite two shipped games and compare scenarios before and after, as `AGENTS.md` requires. |
| R13 | Med. | The engine cannot check the order of steps. | Observed, trace S2c. | `trace-exchange.mjs`, scenario S2c. | If the live model reorders, a blocked crossing succeeds. | None in the engine. Keep the prompt rule and the live cases. | Existing live order cases. |
| R14 | Med. | A counter's running count is absent from the briefing, and every count below the limit reads the same. | Observed, traces S6 and S8. `game.ts:1062`. | Runner: reach the housed hive, then `knock` `knock`. | Neither the player nor the model can say how many knocks so far once `recent` rolls over. | Include the current count of a counter whose action is in reach. Allow `progress` as a list by count. | Briefing test: after two knocks the count is present and the limit is not. |
| R15 | Med. | Built-in sentences cannot be authored and assume an indoor floor. | Observed. `game.ts:352`, `:947`, `:974`. | Runner: `south` `"take basket"` `"drop basket"` `look` | The best moment in my game reads `You take the swarm.` | Optional `taken` text on an object. Neutral wording: "You drop the key." and "The key lies here." | Engine test for both. |
| R16 | Low | A numbered choice appends "with the <item>" to the author's label and asks "Which do you want to try first?" for an either-or question. | Observed, trace S3a. `game.ts:610`, `:826`. | `trace-exchange.mjs`, scenario S3a. | Awkward player text. | Guide wording for `label`. "Which do you mean?" when the options share a verb. | Snapshot of the choice text. |
| R17 | Low | A numbered answer is narrated through a second prompt. | Observed, trace S3a. Inferred scope. | As R16. | Two prompts to keep consistent. | One loop, or engine text for numbered choices. | Existing choice tests. |
| R18 | Low | Redundant and empty fields in the briefing, tool results and tool schema. | Observed, section 3 field table. | As R6. | Cost, and a longer prompt to explain the duplicates. | One representation each. Filter `item` to portable objects. | Briefing snapshot tests. |
| R19 | Low | Guide gaps: `label`, `remote`, `advance`, `status` with `initialDescription`, undefined terms, no mid-sized complete example. | Section 1 table. | Reading. | Guessing. | Replacement wording above. Link Night Ferry with its commands. | `npm run docs:check`, and an authoring test that runs the linked example. |
| R20 | Low | The system prompt always carries rules for mechanisms the adventure lacks. | Observed, 10,036 characters at `9642f5c`. Benefit of trimming untested. | As R6. | Cost, and instructions about things that are not there. | Include a mechanism's paragraph only when the adventure uses it. | Live evaluation set with and without. |
| R21 | Low | A call that names an ID off the current lists fails the whole turn. The lists are advisory (`strict: false`). | Observed with the substitute, [observed-hidden-id.txt](claude-review/observed-hidden-id.txt). Frequency in live play untested. | `node docs/build-plans/03e1-classic-readiness/claude-review/trace-hidden-id.mjs` | Player retypes a reasonable request such as "pick up a stick" if the model reaches for an ID. | Return the rejection to the model once as a `no_action` result so it can answer in prose. Keep the diagnostic. | Callable test: one unlisted target, then prose. The turn completes with no state change. |

### Order of work

1. **R3 and R19 wording.** An hour of documentation that removes the most common wrong first draft.
2. **R1, R2 and the load-time warning.** Small changes to one file and the validator. They restore trust in the runner.
3. **R4 and R5.** One change to `feedback()` and one to the size check, then the live comparison that could disprove it.
4. **Structured steps and a briefing printout for the runner.** This is what lets `implicit` and the interaction aliases go, and it resolves R6.
5. **R8, R10, R11, R15, R16.** Independent small fixes.
6. **R12 and R9.** Format changes. Try them on two shipped games first.

### What worked well and should stay

- **The validator's paths.** Eleven of fifteen mistakes were named with the exact path and rule. Unknown fields are errors, so a typo never becomes a silent no-op.
- **Undo.** It reverted a discovery, the exit it opened, the journal entry and a transfer, exactly.
- **Visible blocks and hidden routes.** A blocked exit stays listed with its reason. A hidden one is absent everywhere, including the model's tool lists.
- **Two solutions through one fact.** Smoke and balm both set one switch, so a third solution would be one more interaction and no duplicated logic. This met the 3E.1 requirement in my game.
- **The stop rules.** Withdrawing tools and rejecting late calls means stopping does not depend on the model.
- **`preconditionsMet` without reasons.** It tells the model an obstacle exists and keeps the prerequisite private.
- **Three tools with lists built from the scene.** The lists tell the model exactly which IDs exist, and the engine rejects any other.
- **Diagnostics for a rejected call.** They name the stage, tool, field and reason and carry no player text.
- **Engine text as the fallback.** In S2b and B1 a failed narration cost no progress.
- **Hints in three levels,** tied to a condition and a place.
- **`--trace`,** with `outcome` and `meaningful` per move.
- **`TRAM.md`** as a worked exchange.
- **The existing engine tests.** `node --test engine/tests/*.test.ts` passed, 124 of 124, in the clean export.

### Limitations of this review

- I did not call a live model. Every statement about what the Game Master would do is untested.
- The substitute replays calls I wrote. It shows what the engine accepts and rejects.
- One author, one game, three locations. I did not use darkness, supply, the encounter, the side quest, containers with a `reveal` policy, sequences or typed answers.
- I am an AI author. The friction I report is what an assistant meets. A person working through an assistant would see less of the JSON and more of the assistant's confusion.
- I did not run `npm test` or `npm run check`. `npm test` begins with a build that writes generated output, and another session was editing the tree. I ran the engine tests alone.
- I did not look at the website, saves, the Gemini path or the storage layer.
- The checkout changed three times under me. I have said where, and pinned the evidence to one commit.
- The genre sketches and the format proposals are reasoning. None has been built.

### Open questions

1. Does the live Game Master ever reveal a `meaning` before the player has earned it? (R7)
2. Does the model need the repeated briefing to resolve "it" and "them" across steps? (R4)
3. At `9642f5c`, `knownClues` is the only place a `fact` reaches the model. Does the `discovery` change in progress cover every case where a rule turns on something the player has not been told?
4. Are interaction `aliases` helping the live model at all? The prompt edit in progress assumes they are.
5. Should an object be allowed in two locations, or is the two-object pattern the intended answer for doors?
6. How many of the prompt's 157 sentences still change an outcome on the evaluation set?

### My judgment on moving from Classic to Adaptive

Not yet, and the gap is small.

The boundary that Adaptive depends on is sound. The engine rules, the model interprets, and no model output can change the world without a ruling. I would build on it.

Three things would get worse under Adaptive if left as they are.

- **The author's test loop.** If an author cannot see what the Game Master receives for a Classic scene, they have no chance of reviewing what it may improvise.
- **The per-turn context.** Persistent improvised facts will add to a briefing that is already repeated five times in one order.
- **Silent state.** A `fact` that changes the world without a sentence is a small version of the main Adaptive risk: the record and the telling drifting apart.

Fix R1 to R5, add the structured runner and the briefing printout, then start Adaptive with the smallest possible slice.

### Ideas for Adaptive, kept separate

These go beyond Classic. I list them because my game asked for them.

1. **An authored question with a model verdict.** The author writes the criterion: "Did the player tell the bees plainly that Tam is dead?" The model returns yes, no or unclear as a tool argument. The engine records the verdict and applies an authored effect for each. This is the `answer` mechanism with judgment in place of string matching, and it is the smallest step I can see from Classic toward Adaptive.
2. **Improvised props.** "Reach through the bars with a stick." The engine would need a way to record that a stick exists and what it can do.
3. **The world acting on its own.** Bees that leave again if not told by dusk.
4. **Consequences the author did not enumerate.** Too much smoke, shaking the branch with no basket.
5. **Characters with motives.** The drawing-room mystery needs suspects who can change their story.
