# 3E.18 · Classic architecture review

[Review scope](PLAN.md) · [Approved lifecycle](../../architecture/execution-lifecycle.md) · [Independent author trial](../../../adventures/classic/test/mouse-matinee/NOTES.md)

**Recommendation.** Keep the callable engine. Simplify the competing ways of executing the same action and the work required to test one. The most important defect found in this review can let a player take a second action after the first should have stopped the order.

Three independent reviewers examined the runtime, authoring and model interface at `3bb306a`. The Engine session assessed test alternatives. Experience updated the guides and a separate reviewer checked them against the lifecycle. The audit covered ten adventures and the starter. The only implementation subsequently authorized here was the Game Master field rename. All other changes below are proposals.

## What the owner approved during review

The author guides at `ac15da6` and `a205772` explain the timing rules and show a real clarification. Format 21 at `18cdb42` renames the fields that **instruct** the Game Master. The prefix indicates the intended reader. Never use it to conceal a puzzle solution.

| Author writes | Replaces | How the model uses it |
| --- | --- | --- |
| `gmVoice` | `voice` | Sets the overall style. The live briefing still uses `voice`. The older optional `banter` record also uses `gmVoice` for its voice. |
| `gmActionMeaning` | `actionDescription` | Describes which request fits the action. A reachable action carries this as `meaning`. |
| `gmInputGuidance` | `inputGuidance` | Explains how to supply a parameter. The tool schema uses `description`. |
| `gmNarrationGuidance` | `guidance` | Suggests how to describe an outcome. Applies on locations, routes, objects, interactions, location timing rules and paraphrasable discovery effects. |

Keep `gameMasterName` for a public identity. `premise`, descriptions, observations, labels, refusals, quotations, hints and endings can reach the player directly. `aliases` provide shared vocabulary, including checks for ambiguous direction shortcuts. The engine can show `choiceText` directly and includes it as `label` when the target is in reach. These fields have different jobs from instructions.

## Choices and repeated verbs

In *Telling the Bees*, “Put the bees in the hive” could mean either hive. With the swarm in hand, a scripted clarification produced the following prompt through the real engine.

> Which would you like? 1. house the swarm in the straw hive · 2. house the swarm in the painted hive

The two choices contain these tool arguments.

```json
[
  {"verb":"house","targetId":"hive","item":"swarm"},
  {"verb":"house-box","targetId":"box","item":"swarm"}
]
```

The player’s `2` selects an action to check. A label grants no permission. Currently `verb` uniquely identifies an authored interaction. There is no separate `actionId`. The two rules both store a swarm but have different destinations, refusals and descriptions.

**Can we remove `choiceText`?** Combining the verb, “the” and the target’s lowercased name matched 8 of 37 authored labels across the ten games and starter. Some differences were harmless. “Throw the troll” changed the meaning of throwing a boulder **at** the troll. “Insert the signal box” reversed the roles of the token and slot.

| Alternative | What it costs |
| --- | --- |
| Keep every label | Reliable numbered choices. Authors write a line for every action, even when nobody needs to choose. |
| Ask Terra to supply a label with each clarification | No extra request if generated alongside the options. A plausible label can misstate an action or suggest hidden knowledge. A model-free fallback still needs safe wording. |
| Show the differing public names and allow an optional label | “1. Straw hive · 2. Painted hive” works when the target alone distinguishes the options. It cannot distinguish opening and closing the same gate. |

**Proposed trial.** Use `gmActionMeaning` to give the model context. Avoid a second instruction field for choices. When only one public detail distinguishes the intent, use its displayed name. If multiple actions share a target, test a model-supplied label against an optional authored `choiceLabel`. Keep validated actions in order. Reject duplicate or missing options, recheck on selection and use a plain question if no safe label exists. Compare two hives, two ways to use one object, an ambiguous item, a stale target and recovery with no live narrator. Keep `choiceText` until the alternative works.

**Proposed shared verb.** Let authors use `put` on both targets. The model should turn “put the bees into the straw hive” into the following request. These new IDs are illustrative.

```json
{"verb":"put","item":"swarm","targetId":"straw-hive"}
```

“Straw” identifies the hive. A separate material parameter could disagree with the target. Reserve parameters for details the game actually uses, such as a count or a rhythm. Keep item and destination as checked references. An interaction could then read as follows, with final spelling still open.

```json
{
  "verb": "put",
  "targetId": "straw-hive",
  "gmActionMeaning": "Settle a carried swarm in the old straw hive.",
  "effect": {
    "type": "store",
    "item": "swarm",
    "missing": "You have no bees to give it.",
    "rejected": "The straw hive is for bees and nothing else."
  },
  "onSuccess": "The bees pour through the straw doorway like dark water going home."
}
```

Use a second `put` entry for `painted-hive` with its own observations and rules. Match by verb and target. A missing target with several possible matches calls for a choice. The current format requires unique verbs and `choiceText`. The proposed example does not load today.

**Separate state from the action that produced it.** Currently `{"stored":"house"}` means the straw-hive transfer’s item is in its recipient. Prefer `{"item":"swarm","inside":"straw-hive"}` for that condition. In an in-memory copy, replacing all 16 Bees `stored` and `notStored` tests with `inside` and `notInside` using the current IDs `hive` and `box` preserved all 57 turn states, replies and recorded provider requests across the three routes. This tests the state predicates only. It does not establish that repeated verbs already work.

For event references, compare `{"after":{"verb":"put","targetId":"straw-hive"}}` with requiring a separate rule key. Prefer a qualified reference only where the verb alone is ambiguous. Verify `after` endings, hints linked to attempts, discoveries, automatic container verbs, location-specific availability, conflicting parameter definitions and hidden targets. Try a bare “put them in the hive”, a clearly named hive, a wrong item and two actions on the same object. Avoid making every author maintain two identifiers.

## Where separate paths disagree

| Reproduction | Observed at the review baseline | Recommended decision and proof |
| --- | --- | --- |
| On the starter gate, move the player to the current dunes, then take the kite. Compare `effect` with `effects` containing that one move. | The single move previews unavailable and blocks. The array previews available, reports no change and allows the pickup. | Use one preparation path for preview and execution. A single move to the current location should block in either spelling. Test object and player moves, a real group with other useful work, an automatic fall and undo. Keep multi-effect atomicity. |
| Start with two choices. Ask a location question through the scripted proposal helper and through `play`. | The helper discarded both pending choices. Live-style conversation preserved them. | Move direct reads to scene and briefing checks. Exercise conversation through `play`. Retire script-only `question`, `quote` and `possibility` after covering choices, hints, undiscovered facts and clocks. Only the Tram uses `possibility` in the active games. |
| Supply a numbered choice whose shortcut asks for narration with tools withdrawn. Mix valid narration with a function call. | OpenAI fell back. Gemini displayed the prose. Gemini also accepted an unexpected user role. Neither executed another action. These were simulated provider responses. | Share Gemini response validation between the shortcut and tool path, with a strict text-only rule for the shortcut. Check fallback, one state change, one save and one undo. |
| Compare live configuration to older narration modes. | Both configured providers use whole replies. Comparison-only branches still support partial reactions, `banter` and alternative guidance handling. | Migrate useful tests before retiring those branches and the unused `unattempted` field. Retain factual fallback, quotation checks, critical warnings and shortcut narration. Check the exported interface before removal. |

See [action checks](../../../engine/classic/core/game.ts), [turn orchestration](../../../engine/classic/index.ts), [Gemini shortcut](../../../backend/classic/ai/gemini.ts) and [callable adapter](../../../backend/classic/ai/callable.ts). These findings do not require a second interpreter or another provider abstraction.

## Authoring and testing

**Give mechanics tests a shorter form.** The [Mouse Matinee author](../../../adventures/classic/test/mouse-matinee/NOTES.md) got the offstage lift right on the first try. Requiring a second, reversed rhythm added 16 story lines, 18 lines to the winning case and 17 lines for the blocked route. The first failed replay was a stale assertion. Repeatedly supplying dialogue for mechanical checks was the bigger burden.

An independent reviewer replayed both routes with explicit actions through `play`. All 12 turn states and event outcomes matched. Five drum records would take 993 minified characters instead of 1,652 using a compact form. Here is a proposed case entry, **unsupported today**.

```json
{
  "steps": [
    {"verb":"play","targetId":"drum","parameters":{"beats":["long","short","short"]}}
  ],
  "expect":{"state":{"properties":{"drum.phrases":1,"stage.lift":0}}}
}
```

Use one loop per command so three steps advance the turn clock once. Flag any unconsumed steps unless a stop was expected. Test counted versus repeated actions. Require player wording when a puzzle needs literal evidence. Retain recorded exchanges for provider envelopes, argument correction, exact quotations, shortcuts, request size and narration. Expanding every short test into simulated prose would keep the main source of authoring effort. A separate English interpreter would reintroduce differences in play.

**Catch mistakes when revising.** With only `hive.knockCount.threshold` changed in memory, the three Bees recordings won at both three and two. At two, the hive fell silent one knock early while the almanac, hint and scripted replies still said three. At four all failed on the final telling in turns 17, 19 and 21. A win alone cannot prove when winning became possible.

Use `--references hive.knockCount` to find direct dependencies. It misses the number inside the almanac’s prose. Have the authoring assistant review prose and rerun just below, at and above the boundary. Check the actual ruling before the last knock, the first silence, a repeat and the wrong hive. Prefer this trial to adding interpolation or a new rule language.

**Comparison symbols.** The owner favors `<`, `<=`, `>` and `>=` across numeric properties and parameters. Keep direct equality and decide the explicit equality and inequality spelling alongside symbolic bounds and parameter arrays. Preserve `crosses` and `becomes` for changes over time. The ten adventures contain 23 uses of the four ordering operators. The author sees this syntax. During play the engine evaluates it locally. No inference speed improvement is assumed.

- Current format 21 — `{"if":[{"drum.phrases":2},{"stage.lift":{"lt":"max"}}]}`
- Proposed — `{"if":[{"drum.phrases":2},{"stage.lift":{"<":"max"}}]}`

## Timing and cave behavior

| Candidate | What the experiment showed | Recommendation |
| --- | --- | --- |
| Let all location timers run | With air at zero and water at two, two unconditional decrements left a location at (0, 2) after one wait. The same arithmetic on the player or an object gave (0, 1). A location selects one rule, even if its value is already at the limit. | Retain the approved semantics. Warn when an unconditional property rule shadows a later location rule. An automatic move can be ineligible remotely, so it needs a different check. Try two independent timers in an actual story before considering a change. |
| Replace the three exclusions on the dragon’s floor | A new safe alcove inherited the parent hazard and caused immediate defeat on an awake start. Testing reach happened to work until a child allowed shared reach. | Keep `at` inclusive. Show the positions affected by a map edit. Compare an explicit `atExactly` test if another puzzle needs it. |
| Express the guarded passage with flags and blockers | The replacement could warn and kill but failed wait-then-cross and retreat based on the side of arrival. | Keep the [crossing policy](../../decisions/029-movement-and-consequences.md) until a simpler version handles waiting, observation, direction, noise, retreat and undo. |
| Replace `firstUse` with a Boolean transition | Opening, closing and opening worked. Prying, closing and opening warned on the wrong action. | Preserve the distinction between first use of a verb and the first change of a property. |
| Remove `player.struck` from the dragon story | Folding the action text into the ending kept victory but put landing before the strike in fallback narration. | Check event order as well as final state. A successful interaction can need its own observation. |

The author guide now covers setup, a step versus a turn, the lamp’s last unit, global checks, position and travel priority, silent updates, reactions, endings, interruptions, narration and recovery. See [the rule tables](../../../authoring/classic/FORMAT.md#before-the-next-prompt) and [the execution walkthrough](../../../authoring/classic/ENGINE.md#when-does-a-move-take-effect). The [human-approved lifecycle](../../architecture/execution-lifecycle.md) remains unchanged. Any proposal changing its behavior needs separate approval.

## The Game Master and request size

Keep one checked action at a time. [The original comparison](../../decisions/009-live-tools.md) improved from 52 to 61 correct turns in 62 trials. Preserve the opening briefing, ordered calls and results, and only the newest complete follow-up briefing. Keep `inspect` for incomplete inventory. A shorter prompt should say explicitly that only a resolved action spends a step. The current “One call completes one step” also appears alongside instructions for free lookups and corrected calls.

The audit replayed nine adventure recordings and three template recordings locally through each adapter. These cover a subset of games. The full offline suite also exercises the other games.

| Per adapter | OpenAI | Gemini |
| --- | ---: | ---: |
| Recorded turns | 111 | 111 |
| Turns without a request | 29 | 29 |
| Shortcut narration requests | 3 | 3 |
| Callable requests | 158 | 158 |
| Largest serialized request, characters | 28,710 | 28,100 |
| Largest request in the separate padded five-action check | 38,811 | 38,030 |

The fixed instructions used 13,337 characters per callable request, about 63% of the serialized total. The repeated action schema in clarification represented about 3.6%. Both adapters completed the padded order under the 60,000-character limit. These counts measure characters. Caching, quality and latency need matched live measurements.

First compare a shorter fixed prompt with the present one. Keep authorization, blocked orders, secret handling, continuity, correction and story voice in the evaluation. Blindly judge the prose. Test a scene-specific prompt only if it can beat the simpler version. Leave the action loop intact.

## Recommended next discussion

1. Resolve equivalent movement and the divergent conversation and provider paths. Reproduce both providers’ shortcut behavior with offline substitutes and ensure only one action is saved.
2. Pilot compact mechanics cases and the Bees boundary checks. Decide how shared verbs, choice labels and comparisons should read before another format cut.
3. After those changes are agreed and checked, proceed to 3E.19 independent adventure creation and human Classic acceptance. The owner decides when Adaptive starts.

## Verification and limits

- `npm run check`, `npm run docs:build` and `npm test` passed. The reviewed baseline ran 521 tests. Format 21 ran 523, including rejection of old instruction names and tests of the new ones. All five guide pages built. The seven recorded Tram moves replayed with the current engine.
- Reversing only the renamed keys and format number reproduced all ten original adventures and the starter. The 12 recorded cases per adapter produced identical requests, replies and turn states before and after the rename. That covers 222 recorded turns and 322 simulated requests. Typing `2` on the hive clarification placed the swarm in the painted hive.
- Format 21 requires a fresh run. No live model calls, deployment or changes to the approved lifecycle. No change to the meaning of a control, a step, a turn or a choice. Comparable live quality, cost, latency and independent Classic acceptance remain open.
