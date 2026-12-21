# Thinking architecture

**Question.** Can a Game Master run a small prose module, honor a player's unusual idea and remember its consequences with just one notebook? Start with a private rehearsal. Use the same world and same tests for both models. [Product intent](../requirements/thinking.md) · [Short rescue](../build-plans/04a-thinking-experiment/PLAN.md) · [Longer delivery](../build-plans/04b-incremental-notebook/PLAN.md).

## Division of labor

| Concern | Classic | Thinking trial |
| --- | --- | --- |
| Adventure | Validated JSON, named actions and effects | One complete Markdown module, including secrets |
| Interpretation and judgment | The model chooses one action. Code rules on it. | The model judges a plan, plays the cast and proposes the resulting record. |
| Author's constraints | Code can guarantee the combination lock | Plain instructions under test. An evaluator can detect a breach without preventing it. |
| Continuity | Typed game state and recent exchanges | One editable playthrough record and recent exchanges |
| Shared responsibility | Session isolation, provider transport, accounting, valid response, durable turn and recovery | Same responsibilities. Reuse transport and metering now. Test local snapshots before connecting any database. |

Keep Classic playable on its own. Two different ways to run a story don't require two websites. Avoid coupling a small trial to Classic's parser, action vocabulary or hidden rules. Access to the model and paid services belongs outside the engine. Keep test scenarios, scoring and the module outside the player bundle.

## What happens on a command

1. Give the model its standing role, **the whole original module**, the saved notebook, the last few complete exchanges and current input, clearly separated. Include the whole module again after a tool call. Never silently truncate a module.
2. The module describes the starting situation. The notebook records changes specific to this run. A rope tied to a beam is no longer in a pack. A claim by a visitor changes what a guard has heard, without making it true.
3. Respect the [execution lifecycle](execution-lifecycle.md). Resolve each step in order from its starting place, apply consequences, finish the move and check the ending before another step. Stop on refusal, interruption or ending. No timers or additional hooks in this fixture. A tool round trip is never an extra fictional action. Check these behaviors from outside the trial. This rehearsal does not implement arbitrary Classic rules.
4. Ask the Game Master to return the reply, ending status and notebook update together. It can replace the record in `rewrite` or change selected passages in `patch`. An older comparison mode, `edit`, makes a separate tool call and reads back the proposed record. The editor can only change the current in-memory notebook. It has no shell, paths or access to other sessions.
5. Validate shape and limits, commit the reply and notebook together once. A declared win or loss closes play until recovery. Undo restores the prior notebook and outcome, removing later unchanged exchanges as well. An unchanged turn uses `null` in `rewrite` or `[]` in `patch`. The harness compares text, so a rephrasing can consume an undo point. A JSON round trip in the tests confirms that the same request ID and command cannot commit twice in that snapshot. The terminal does not write saves. The player sees the reply and, when applicable, the victory or defeat label. When unsure the model can ask a question. A failed provider request leaves the prior state retryable.

## How a single response updates several facts

Suppose the player says “Leave the pole here and take the parcel.” The last two exchanges may have been about the bridge. The saved notebook still says who has what.

```text
Location: Bridge End
Pole: player
Parcel: beside sign
Promise: return pole to Kit
```

In `patch` mode the model sends one proposal. It chooses the edits as well as the words the player will see.

```json
{
  "reply": "You prop the pole against the sign and pick up the parcel.",
  "edits": [
    {"find":"Pole: player","replace":"Pole: beside sign"},
    {"pattern":"^(Parcel: ).+$","replace":"$1player"}
  ],
  "outcome":"playing"
}
```

[The editor](../../experiments/thinking/patch.mjs) changes the pole line first. The pattern matches the entire parcel line. The parentheses capture `Parcel: `, and `$1` puts that label back before `player`. The promise survives word for word. On the next command, the model reads the full updated notebook. Labels are a convention the model can invent for the story. The harness knows nothing about parcels.

| Edit | Meaning |
| --- | --- |
| `{"append":"Kit has seen the letter."}` | Add a nonblank passage on a new line. This can start an empty notebook. |
| `{"find":"sealed","replace":"open"}` | Change exactly one literal passage. Dollar signs are ordinary text here. |
| `{"pattern":"^Debt: .+$","replace":""}` | Remove the matching passage. An empty replacement also deletes a literal match. Include the newline to remove the line break. |
| `{"write":"Location: Dock"}` | Replace everything. Use alone to initialize or compact the record. |
| `[]` as the edit list | Leave all notes untouched. A question can still receive a reply. |

The model supplies data. It cannot run code. A search must match one nonempty passage, including when checking for overlapping matches. For example, `aa` occurs twice in `aaa`. Patterns use RE2JS multiline matching with LF line boundaries and no surrounding slashes. Double backslashes in JSON. Use `$1` to `$9` for participating groups and `$$` for a literal dollar. The editor rejects `$10`, absent captures, counted repeats, inline flags, lookaround, pattern backreferences, brace escapes and nested character classes. It permits ordinary captures and `(?:...)`. The guard limits nesting to eight levels, captures to nine, simple quantifiers to sixteen and compiled program size to 256.

A batch holds at most 12 edits. Lengths count UTF-16 units. A pattern can use 240. An append, literal search, replacement template or expanded replacement can use 1,000 each. Every intermediate notebook must fit 4,000. Only the completed batch trims outer whitespace. A changed notebook must end nonblank and contain complete Unicode characters.

**When an edit fails**, discard all provisional edits and withhold the reply and outcome. [The adapter](../../experiments/thinking/master.mjs) sends the original request again with the rejected proposal, a short reason and the edit number, starting at one. Zero marks a problem with the whole list. The model gets one chance to supply a complete corrected response. Only acceptance creates history or a checkpoint. A second rejection, invalid outer reply, missing receipt or lost connection leaves the previous session intact. A paid attempt still counts against the meter. We verify the text operation. Whether a handoff was possible is still the Game Master's judgment.

## When to add a tool

First ask whether the module makes intent clear and whether the model saw the right record. Test the same situation on stronger and cheaper models. If an explicit promise still fails, isolate the smallest check. A private combination verifier could withhold a code, while an object transfer could prevent duplicate ownership. Avoid carrying over a complete rules engine to fix one failure. No such capability is assumed in the minimum trial.

## What 04A taught us

Keep **one product with two ways of deciding what happens**. The rehearsal shares the OpenAI transport, receipt checks and spending ledger with local Classic tests. It imports no puzzle logic. Leave publication, identity, save storage and UI with the application. A future website integration would pass a mode-specific runner a frozen session and player intent and receive one complete proposed turn. It would still have to verify the session version, isolate private state and commit exactly once. The terminal is single-user and serial. It has no database of games or concurrency guarantee.

```text
                  Author's module, current notebook, two exchanges
                                      |
Player command --------------------> Game Master
                                      |       ^
                                      |       |  only in the editing trial
                                      |       +----- exact edit and readback
                                      v
                               proposed turn
                                      |
                           validate all fields
                           /                 \
                    reject                   accept
              keep prior snapshot    save one new snapshot
                                               |
                                    display reply and ending
```

In the default trial, one model request returns a public reply, a replacement string or null, and an outcome. A note could read “Moss lent me a key. Neri didn't see the exchange.” The model decides whether a key really changed hands and who could know. Code checks the envelope and limits. It cannot verify this statement, catch every leak or prove an ending was earned. Never give the notebook privileged instructions or expose it in a player view.

**Use replacement for the short module.** The two models managed short notes, including an unexpected rescue. The observed four failures involved a deliberately dense record exceeding the 1,024-token response budget. The 4,000-character limit on an accepted notebook cannot guarantee that it will fit in a model response. Input, output and character limits are different. See [the comparison](../build-plans/04a-thinking-experiment/RESULTS.md).

**Keep exact editing as a measured alternative.** One optional function, `edit_notebook({find,replace})`, changes a unique literal passage or appends a line when the search is empty. No access to files. The harness sends back the complete proposed notebook, or the unchanged notebook and a reason. Permit one correction of a rejected edit. After success withdraw the tool. The final reply must leave the memory field null. A failed readback or final response discards the draft. Replaying the current exchange with a readback costs more requests and input tokens. A syntactically valid edit can still record the wrong fact. Use this path explicitly for tests, never as a silent retry.

The [local runner](../../experiments/thinking/) keeps the model request separate from the provider-free session. It never reads a Classic save. The only top-level text shown from the module is the delimited opening. Evaluation commands use synthetic worlds and print private diagnostic data. Keep their output out of Git.
