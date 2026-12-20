# 013 · Test the same actions the Game Master uses

[Decision 033](033-shared-verbs.md) adds compact mechanics cases alongside recorded tool exchanges.

Accepted for Step 3E.2 planning. Extends [006](006-language.md). Supersedes the offline English interpreter provisions of [009](009-live-tools.md) and [011](011-provider-turns.md). The [plan](../build-plans/03e2-classic-simplification/PLAN.md) separates these boundaries from implementation choices still under review.

## Context

An author wrote “try the new house” to steer the offline interpreter toward a painted hive. That phrase reached the live Game Master as an alias. In the cave the offline command “take stone slab” picked up the sunstone. A passing English script could therefore prove the wrong result, and a failing one could push authors to change a valid puzzle.

## Decision

Give authors a deterministic way to try the same public operations the model can request. Use the same validation, evolving set of targets, action checks, stop rules and turn boundaries. A test may assert what must happen. It cannot grant knowledge, change the world directly or supply a different implementation of a rule.

Keep test instructions and expected answers outside the adventure and outside the playing model's context. Let an author see the actual model briefing, available tools and results for a disposable run. Keep provider transport details and credentials in the backend. A Game Master view can suggest solutions and must remain distinct from the player view. The engine still works offline.

**Remove the offline English interpreter in 3E.2.** Migrate its consumers and delete the parser, including any test-only equivalent. No guessing a verb, object, count or order from a sentence outside the live Game Master. Exact controls, unambiguous bare directions, numbered choices and deterministic puzzle checks still belong to the engine. Natural aliases may help the model. Never require an author to add phrases solely to steer a test.

Keep local testing free and usable with no network. Scripted tool calls and recorded replies remain legitimate test inputs. They describe a specific sequence of operations, without guessing how a model would interpret a sentence. Free-form play requires an explicit live selection. Removing the interpreter must never route a previously local request to a paid model.

**Local tools first.** A tool-enabled assistant may author cases or act as Game Master directly through the disposable local driver. Hosting the assistant's model remotely does not change the runner boundary. A browser-only cloud chat with no local tools is a possible future workflow. Defer the manual relay, remote integration and related acceptance checks. A model that wrote the solution or reasons differently from the configured Game Master can mask missing context. Keep rehearsal evidence separate from live model results.

## Consequences and checks

A structured win demonstrates one reachable path. A live evaluation checks understanding, choice of actions and narration. A person judges fairness and enjoyment. Report each separately. Only live tests can compare the effect of changing the Game Master's instructions.

Use the real provider adapter with a substitute transport for integration tests. A shortcut, tool call and narration request need different coverage. A local case can replay completed exchanges from its starting state and expose the next unanswered request without a waiting service. Keep the player transcript separate from the model view and the author report. Label scripted turns **wording not checked**.

Before retiring the interpreter, capture the old operations and results independently of the replacement. Review known mismatches. Use identical player wording with the live model to test reversed hive order. Inspect a hidden route before and after discovery. Verify stops, undo, a failed assertion and a missing reply after a successful action. Keep unknown IDs, test answers and unpublished material out of the player interface and diagnostic logs.
