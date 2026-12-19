# Pass 1 findings, frozen before reading the implementation

Written 2026-12-19 on branch `codex/3e1-classic` at `e2cfa04`, working tree dirty (five modified docs, two untracked files). Nothing below was revised after Pass 2 began. Pass 2 conclusions are in [the report](../CLAUDE-REVIEW.md).

## What I knew beforehand

No earlier sessions or memory of this repository. Before Pass 1 I had seen only `AGENTS.md`, the git status (file names, including `docs/decisions/012-route-conditions.md`) and the review prompt. In Pass 1 I read `authoring/README.md`, `FORMAT.md`, `PRINCIPLES.md`, `ENGINE.md`, `TRAM.md`, the three SVGs, `templates/starter.json` and the first 100 lines of `examples/tram.json`. I did not open the GitHub link to The Hollow That Answers, any file under `engine/`, `backend/`, `web/`, `adventures/`, `scripts/` or `docs/`, or any earlier review.

`RESULTS.md` appeared in the build-plan folder while I worked. Another session was writing there. I did not read it in Pass 1.

## The game

**Telling the Bees.** Old Tam Wray kept bees for sixty years and died in the night. Nobody told the bees, so they left. Find the swarm, bring it home and break the news the way the custom requires. Narrator: Mrs. Pell, a neighbour talking over the wall.

Three places: kitchen, bee yard, orchard. Files: [first draft](telling-the-bees.draft1.json), [current](telling-the-bees.json), [late change](telling-the-bees.v2-crepe.json).

| Requirement | How the game meets it |
| --- | --- |
| Clue to notice | Tam's almanac: knock three times with the door key, tell them at the straw hive. |
| Obstacle with two solutions | The swarm must be settled before it can be taken. Smoke it (smoker lit at the kitchen stove) or lure it (lemon balm plus the catching basket). Both set the same switch. |
| Visible blocked way | The orchard gate, bolted on the far side. The hedge gap is also blocked while carrying the swarm. |
| Discovery that changes what the player can do | Examining the straw hive reveals the badger gap, a new exit. |
| Recoverable mistake | Housing the swarm in the new painted hive. The bees go in, nothing works, and the player must shake them out and rehouse them. Forgetting the key or an unlit smoker also costs a return trip. |
| Wished-for action | Telling the bees in the player's own words, where a plain truth works and a euphemism does not. |

## Results (observed, offline runner only)

Commands are in [run-checks.sh](run-checks.sh). Output is in [observed-pass1.txt](observed-pass1.txt). Loading and winning are separate rows.

| Check | Expected | Observed |
| --- | --- | --- |
| First draft loads | Opening scene | Loaded on the first attempt. |
| First draft wins | Win by either solution | Did not win. Two authoring errors found by play (below). |
| Current file, solution A (smoke) | Win | Won in 17 moves. |
| Current file, solution B (balm), fetching the key late | Win | Won. Return trip preserved hive and counter state. |
| East through the gate before unbolting | Refused with the reason | Refused. Exit listed as `(blocked)`. |
| Hedge gap before examining the hive | Unknown | `Nothing happens.` Exit absent. |
| Take swarm unsettled / without basket | Two different refusals | Both shown, in order. |
| Tell before housing, after two knocks, without key | Refused, no win | Refused each time. `won` stayed false. |
| Repeat light, smoke, unbolt | Refused | Refused. Fourth knock gives the `after` text. |
| Wrong hive, then recovery | Unease, refusal, recovery, win | Worked as designed. |
| Undo a discovery | Journal and exit revert | Reverted. |
| Undo a transfer | Swarm back in hand | Reverted. |
| `knock hive three times` | Three knocks | `Iron raps on the hive stand 3 times.` |
| Carrying the swarm through the gap | Refused both ways | Refused both ways. |
| Live briefing size | Under 9,000 | 1,997 to 5,184 characters. The yard uses 58% of the limit in a three-location game. |

## What the guide made me guess

1. **What `fact` does.** I put the discovery in `fact` and the player never read it. Examination printed only `examination`. The fact went silently to the journal and the new exit appeared without a word. Fixed by moving the sentence into `examination`.
2. **How `status` combines with `initialDescription`.** Both print. My smoker "sits cold on the hob. It is cold."
3. **What an interaction `label` is for.** It never appeared in any output I saw. Still unknown at the end of Pass 1.
4. **Whether a `store` target needs a `container` policy.** It does not.
5. **The shape of an object's `take` list.** Guessed from `requires`. Correct.
6. **How `advance` builds its sentence.** The engine appends "once" or "3 times" to `event`. That count is per command, so the first and second knock read identically.
7. **What `repeat: "stop"` does.** Never found out. Used `continue`.
8. **Whether a switch can sit on a portable object.** It can.
9. **Where `remote` text shows.** Everywhere the target is out of reach, including two rooms away, so it must make sense anywhere.
10. **What `cue` looks like in play.** Avoided it.
11. **How the offline interpreter reads two-object commands.** See below. This cost the most time.

## Friction, in the order I hit it

**F1. The offline runner cannot say "put the swarm in the straw hive".** With that exact phrase listed as an alias and as an `implicit` phrase, the reply was `You cannot do that there.` Trial and error showed three rules the guide does not state. `VERB ITEM` works. `VERB ITEM in TARGET` never works. An `implicit` phrase that contains one of the target's own names offers the target to itself, so `house in straw hive` answered `The straw hive is for bees and nothing else.` while I was holding the swarm. I ended up writing aliases such as `house the bees` and `try the new house` that exist only to steer the test tool.

**F2. A shared alias hides the second object.** Both hives have the alias `hive`. `examine painted hive`, `examine new hive` and `examine white hive` all described the straw hive and triggered its discovery. Only `examine box` reached the painted one. No question was asked and nothing warned me at load time. `knock on painted hive` knocked on the straw hive.

**F3. Two generic refusals carry no reason.** `You cannot do that there.` and `Nothing happens.` covered at least five different causes: target out of reach, verb not recognised, item named with a target, hidden exit, target named instead of item.

**F4. A gate has only one side.** The gate object lives in the orchard. In the yard, where the description says the gate is in the east wall, `examine gate` asked what I wanted to examine and `open gate` did nothing. I added a second object for the yard side and a `remote` refusal. The `remote` text shows for `unbolt` but not for `unbolt gate`, because `gate` now names the yard-side object.

**F5. One effect per interaction, and effects are unconditional.** I wanted shaking the branch without a basket to scatter the swarm, and too much smoke to drive it off. Neither fits. A consequence that depends on state needs a second interaction with the opposite prerequisite.

**F6. No OR.** The goal text for "bees housed in either hive" needs two identical entries. The stragglers detail needs two negated conditions.

**F7. A carried container cannot exist.** Containers are fixed. The swarm and the basket are two inventory items joined by a `take` rule. Dropping the basket leaves `Swarm (in the basket)` in hand.

**F8. Built-in sentences cannot be changed.** The best moment in the game, shaking ten thousand bees into a basket, reads `You take the swarm.` Dropping something in an orchard puts it `onto the floor`.

**F9. JSON syntax errors have no line number.** `Invalid JSON. Check quotes, commas and closing brackets.` in a 600-line file.

**F10. Some validation errors point away from the cause.** Forgetting `portable` on the swarm reported `hints.telling.if[0]: expected a portable item and a distinct container.` A misspelt object ID in a condition reported `expected a portable item.`

**F11. `restore` with no safe point returned to the start without asking.**

## Author mistakes on copies

Fifteen broken copies are in [mistakes/](mistakes/), generated by [make-mistakes.mjs](make-mistakes.mjs). Output is in [observed-mistakes.txt](observed-mistakes.txt).

| Mistake | Error | Did it lead me to the fix? |
| --- | --- | --- |
| Trailing comma | `Invalid JSON. Check quotes, commas and closing brackets.` | Partly. No line or column. |
| Route to `orchrad` | `locations.yard.routes.gap.to: unknown destination.` | Yes. |
| Detail `if` written as one object | `locations.yard.details[4].if: expected a list written as a JSON array.` | Yes. |
| Prerequisite `if` written as a list | `interactions.tell.requires[1].if: expected an object.` | Yes. |
| `otherwize` | `interactions.knock.requires[1].otherwize: unknown field.` | Yes. |
| Forgot `portable` on the swarm | `hints.telling.if[0]: expected a portable item and a distinct container.` | No. It names a hint, not the object. |
| `{"held":"baskt"}` | `objects.swarm.take[1].if: expected a portable item.` | Partly. Right place, wrong diagnosis. |
| `known` on an object with no clue or fact | `objectives.when[4].if[0].known: expected an object clue, fact or discover interaction.` | Yes. |
| Interaction named `take` | `interactions.take: reserved action ID.` | Yes. |
| Extra prerequisite that changes the puzzle | Loads. | The validator does not judge winnability. The guide says so. |

Three corrected copies (`m02`, `m04`, `m08`) replay the smoke solution to a win.

## Late design change

"The custom also needs black crepe tied on the hive." [late-change.mjs](late-change.mjs) applies it and counts **10 places** in the file: content version, a new object, a new interaction, one prerequisite, the clue text, a split objective entry, a scene detail, two hint strings and the kitchen description. Every saved command list also changes. The new version loaded and won on the first run.

## Ideas the format did not support

1. Judging what the player says to the bees. Smallest compromise used: the engine checks the ritual, the narrator performs the words.
2. A basket that holds the swarm.
3. An action whose result depends on state (shake without a basket, smoke twice).
4. The world acting without the player: untold bees leaving again, a smoker going out.
5. One gate seen from two places.
6. Different text for the first, second and third knock.
7. A written result for taking or dropping a particular object.
8. Resetting a counter when its premise is undone.

## First impressions of the field names

Unclear on first reading: `fact`, `clue` and `cue` (three near-synonyms); `label` beside `meaning` and `aliases`; `implicit`; `remote`; `approach` (it describes the ways out); `departed`; `objectives.when`; object `inventory` (a note shown in the bag, not the bag); `event` (a failure noise in a prerequisite, a success phrase in `advance`).

Inconsistent: `if` is a list in five places and a single object in two. On an object, `inside` names the container. In a condition, `inside` names the item and `container` names the container. `switch` is an object field, an effect type and, as `switched`, a condition, and it stands for lit, open, calm or paid. `stored` takes an interaction ID where every other condition takes an object or counter. `clue` and `fact` on objects mirror `literal` and `observation` on `discover` under different names.

Clear: `requires` with `otherwise`, `held`, `near`, `known`, `not`, `startingLocation`, `portable`, `examination`, `details`, `routes`, `hints` with `nudge`, `clue`, `solution`.
