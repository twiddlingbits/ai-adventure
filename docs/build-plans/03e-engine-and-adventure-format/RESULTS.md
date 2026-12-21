# Step 3E · Engine and adventure format results

Completed locally through `61a5ac8`. [Plan](PLAN.md) · [Author comparison](AUTHORING.md) · [Decision 010](../../decisions/010-visible-and-reachable.md). [Provider trials](PROVIDERS.md) · [Independent reviews and recommendations](REVIEW.md). No deployment.

## Final Classic checks

The initial format work landed in `56550ad`. The live default and optional narrator name landed in `ae849bf`. The guide trial, content fixes, follow-up handling and regression tests landed in `61a5ac8`. Type checks, 235 offline tests and the five-page tzDocs build passed. We repeated the final live checks on the selected default, GPT-6.1 Terra. Earlier Gemini results remain below. The open Gemini timeout investigation and cave balance testing remain separate from the format decision.

| Private Terra run | Result | Requests / tools | Median / p95 for turns using the model | Estimated USD / unconfirmed hold |
| --- | --- | --- | --- | --- |
| All six adventures | 10 wins in 79 turns, including 18 shortcuts | 123 / 62 | 2.30 / 3.45 s | 0.190 / 0 |
| Focused trials | 61 of 62 passed, 65 turns | 144 / 82 | 2.38 / 5.11 s | 0.104 / 0.053 |

The slow turn timed out on request three of four requested actions. The player saw the opening and examination. The ruby stayed in the chest. Isolation rerun with `--serial` passed three of three four-action orders and 15 of 15 follow-ups, about $0.010 combined. This rerun does not erase the timeout. Costs here cover these batches alone, using the local meter. Full routes check for a win on the final move. Focused checks compare the steps or resulting state. Neither guarantees good prose.

On a synthetic conversation about finding a jewel, zero of three short follow-ups got direct answers before the change. We put recent exchanges before the current request and explicitly asked the model to resolve short references from its own previous reply. Three of three then referred to the visible chest. Later replies varied in helpfulness. Some only stated the chest was closed. The live evaluation flags missing subject matter separately from state and tool checks. Read the answers to judge usefulness. No text filter runs during play.

To reproduce privately, run `npm run eval:tools -- games tools`, then `npm run eval:tools -- cases tools "^(followup-|shed-four)" --serial` with the backend credential and an approved meter. Run `node --env-file=backend/.env scripts/check-conversation.mjs` to compare named and unnamed narrators. Both completed the final order without granting anything through chat.

## Can a player try the wrong order?

Yes. A blocked crossing is a normal ruling. The starter gate can be visible even when no route is offered. In a separate six-trial diagnostic run the model sent a visible object as the target of movement three times. One other trial reordered the crossing after a retry and two gave safe replies. That reproduced the technical error. The historical log could not establish which argument the original model sent.

At `6297b0d` a move naming a visible object when **no routes** are available takes the same path as a targetless movement attempt. The engine returns a block and stops. A second call cannot unbolt the gate. Other malformed combinations and unknown IDs still fail closed. We did not add a correction round trip or a language parser. Logs group manual retries by a safe reference and separate attempts by ID. A bounded schema comparison reports the field, expected and received kinds when known. No arguments or model payloads are logged.

Two of six initial live orders silently opened the gate before crossing. After clarifying sequence order, all six stayed outside. The explanations varied. Some described the closed gate without naming the bolt. Reversing the request still worked. Three returns to the original place used move, take, move. Moving the bolt as the method of opening worked once per request. Two deliberate bell strikes still have two consequences.

One of three initial location replies placed the kite in the wrong room. A drop now records the witnessed item and place at that step. All three later replies named the dunes. The last three exchanges are available within the prompt budget. This is short-term context. It does not establish current reach or create a permanent map. One later reply still mentioned mint.

## What Gemini can choose

The three [callable tools](../../../backend/classic/ai/callable.ts) survived the review. The [guide](../../../authoring/classic/ENGINE.md) shows actual target enums, checked against generated requests in the test suite.

| Tool | What it does | What helps the next decision |
| --- | --- | --- |
| `inspect` | Read the public scene or inventory, optionally focused on a target | Scope, completeness and matching items. Reading cannot earn a discovery. |
| `attempt_action` | Try one standard verb or offered interaction | Outcome, observations, changes and unchanged facts, discoveries, exact words, warnings, remaining actions, a fresh briefing and any stop. |
| `game_control` | Request a hint, clarify with distinct options or cancel | The engine owns the prompt and pending choices. The answer may arrive after a save and restore. |

For a closed chest the allowed targets are chest and west. After opening, ruby joins them. Seeing an item behind glass permits looking at it. Picking it up still requires reach. Rejected inputs cannot discover secrets. A declared answer is private even when its public argument type is a string.

## How far the reusable effects go

| Author intent | Current support and limit |
| --- | --- |
| Change a property | A declared switch. In [The Toll Bridge](../../../adventures/classic/test/toll-bridge/adventure.json) drinking spends the dose, leaving an empty bottle. The boulder checks that switch. A second source of strength would justify reconsidering a player property. |
| Move or remove an item | Checked pickup, drop, transfer, landing, loss and removal from storage. Taking from an opted-in container reuses pickup restrictions. Paid fares stay spent. No arbitrary creation or deletion. |
| Advance a counter or record a discovery | Existing bounded counters, discoveries and exact inscriptions remain separate. Inspection cannot substitute for an action that reveals evidence. |
| Trigger an event | A switch interaction can deliver one first-use notice or interruption. Opening the chest and spending the alarm share a ruling. A general event interpreter, named flag map and arbitrary effect lists remain deferred. |
| End the game | Existing checked room finishes, interactions and defeat rules. Reaching the quay with the ruby wins and leaves it held. |

The small design handles the flashlight and a second first-use example on a machine. It does not atomically reset the radio switch on removing a cell or award an arbitrary discovery directly from the plaque answer. The comparison makes no claim about authoring cost versus coding a game from scratch.

## Evidence

Type checking, 220 offline tests, packaging and the five-page author site passed. The docs build needed a retry after a transient Windows rename failure. A synthetic local HTTP run won and a blind player finished without hints. The offline interpreter uses the initial vocabulary, so use separate commands for opening and taking a newly revealed item. A scripted callable test exercises the joined order. Both paths now share step results, stops, readings and fallback assembly. An independent differential review compared 6,798 sequences across 24 scenes. State and outcomes matched. The order of some final readings and the label for implicit choices changed.

Independent review also exposed unsupported nesting, a pickup-guard bypass, a hint that distinguished hidden from absent, a repeated contents line when a light came on, missing placement validation and a conflict between concealed items and shared transfers. Fixes and regression checks are included. A multi-item transfer that could reveal concealed alternatives is rejected at load time. Use separate interactions.

Private, synthetic Gemini 3.8 Flash trials used the same direct route and settings. Per-turn times use nearest-rank percentiles and include transport retries. Costs are local estimates from returned usage. Holds reserve the maximum for unconfirmed calls. The matched runs precede the final continuation reminder.

| Sample | Outcome | Requests / operations | p50 / p95 | Estimated USD / held USD |
| --- | --- | --- | --- | --- |
| Original routes before | 7 wins, 62 turns | 97 / 48 | 3.68 / 8.43 s | 0.220 / 0 |
| Original routes after | 7 wins, 62 turns | 99 / 49 | 3.27 / 10.85 s | 0.232 / 0.029 |
| Focused before | 27/29 state and call checks | 56 / 30 | 5.51 / 19.10 s | 0.125 / 0.061 |
| Focused after | 29/29 state and call checks | 58 / 32 | 4.71 / 16.86 s | 0.134 / 0 |
| Initial shed variants | 24/24 state checks | 51 / 30 | 4.81 / 15.17 s | 0.097 / 0.028 |

The two extra requests on the old routes were a transport retry and an explicitly requested pickup before throwing the boulder. Both reached the intended end. Two pre-change focused replies used factual fallback after narration timeouts. The later focused run preserved an interruption even when Gemini tried another call. The shed matrix covered one ruby, two, wrong item, empty, glass, locked, alarm and premature guess three times each. One wrong-item narration timed out after opening. Factual fallback described the comb without taking it. These samples do not establish improved speed or prose.

**Earlier Gemini follow-up.** A follow-up run added the complete shed trip. One trial executed both moves correctly. One omitted pickup until the next turn and won late. One hit two timeouts on the return. We strengthened the instruction to revisit unfulfilled steps after a success. Two isolated runs then timed out before any ruling, despite a responsive public TLS endpoint. Testing stopped. The cause is unconfirmed. No extra retries, deadline changes or silent pickup were added. For this step the local ledger rose by $1.193, comprising $0.900 of estimated usage and $0.292 of outstanding holds, rounded independently.

Before hosted testing, recheck service timing and repeat `npm run eval:tools -- cases tools "^shed-" --serial`, the focused orders and the seven original routes. Require pickup in the first turn, correct interruptions and no reordered crossings. Stop the queue on a double timeout. Review the narration separately from the state checks.
