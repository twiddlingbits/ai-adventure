# 040 · Return the story and notebook edits together

**Accepted for Thinking 04B.** [039](039-thinking-experiment.md) established that a small prose game can run with a notebook. [04A](../build-plans/04a-thinking-experiment/RESULTS.md) showed two limits. Copying a dense record exceeded the output budget. Calling an editor and reading the answer back nearly doubled requests on a short rescue.

Let the model propose a reply, an outcome and a short list of edits in one response. Apply them in order to a private copy. An edit is a bookkeeping change, never an action in the game. The engine still treats the whole command as one recovery boundary under the [lifecycle](../architecture/execution-lifecycle.md). Validate everything before accepting anything. On a bad edit give the model one chance to repair the turn against the original notebook. An ambiguous match never changes multiple entries.

Support exact replacement, a bounded regular expression with capture substitution, appending and an explicit full replacement. Use a small pattern language with predictable matching costs. No shell, files, code evaluation, host paths or player-facing diagnostics. Limit both the instructions and the expanded result. A full replacement is allowed only by itself. Empty edits mean no change.

Keep the free-form notebook and the complete adventure in context. A line such as “Location” is a useful convention, never a required game schema. Measure natural use, retained facts and cost independently of structured output validity. Keep the earlier approaches for comparison. No changes to Classic, deployment or the public protocol.

[Plan and acceptance checks](../build-plans/04b-incremental-notebook/PLAN.md) · [Results](../build-plans/04b-incremental-notebook/RESULTS.md). Use ordered edits for the next comparison. Both models preserved unrelated facts and the dense notebook with one request per move.
