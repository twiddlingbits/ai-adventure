# Step 3E.2 · Independent review of the plan

Two fresh sessions reviewed the [draft](PLAN.md) before implementation. One checked architecture, existing behavior and migration risks against the repository. The other reviewed the experience of an assistant with only a cloud chat and the supplied material. Neither session wrote the plan or changed files. The lead incorporated the following findings. These are planned checks. No new implementation or live trial was run for this review.

| Finding | Response in the first draft |
| --- | --- |
| Both reviewers found that a person relaying a call could hit the 17-second request or 25-second turn deadline. | A separates manual rehearsal from live timing. Check a delayed paste, timeout, cancellation, stale and duplicate replies and unchanged production limits. |
| A bad second operation can be hidden by successful recovery of a partial turn. | A checks fixture validity independently of the player reply. Test a malformed second step beside a deliberate rule refusal. |
| Game Master vocabulary can suggest the solution. A stronger assistant may also know the story. | A separates author, Game Master and player views. D records prior knowledge, extra hints, model identity and limitations. Replay with Terra even after an assistant succeeds. |
| A persistent chat retains material omitted by the runner. | A requires a complete chest example, per-request identifiers, fresh chats for context comparisons and a record of operator intervention. Rerun corrected drafts against unchanged expectations. |
| Revision numbers and typed commands do not identify the right playback position after rewind. | A binds the position to the rehearsal and checks the real handler for competing tabs, reload, undo and retry. |
| An action alias may stop a direction shortcut taking precedence. | A preserves the collision case while B tests how much vocabulary the model needs. |
| Duplicate receipts can carry old nested scene descriptions. | B checks duplicate requests as well as ordinary large turns. Preserve the original ruling without treating a historical scene as current. |
| Scope could expand to a format redesign or unbounded live spending. | C separates mandatory fixes from trials. B requires an explicit evaluation budget and checks for active holds. |

[Decision 013](../../decisions/013-author-testing.md) and amendments to 009 and 011 now make deleting the offline English interpreter explicit. The [requirements](../../../GAME_REQUIREMENTS.md#how-an-authoring-assistant-tests-a-draft) distinguish the local proof from the browser-only creator workflow.

**Scope change after review.** The owner deferred browser-only cloud chat support and accepted the opening-plus-latest briefing policy. The table records the first draft. The revised local driver has no relay, waiting service or assistant timer. The format review will compare full rewrites before implementation.

## Claude's follow-up on the plan

Claude reviewed the draft and searched the working tree. This was a design review without live trials. The relay conflict was already resolved in a parallel edit. The [current plan](PLAN.md) incorporates the other four prerequisites.

| Decision | Why it matters |
| --- | --- |
| Freeze proposals, state and history before replacing the interpreter. | Two live evaluation scripts derive expected outcomes from it. The migration must preserve independent evidence and flag mistaken matches. |
| Substitute at `settings.direct`, after request construction. | Testing only action dispatch would miss the request cap, tool withdrawal and separate numbered-choice narration. Reproduce the padded five-action failure before live comparisons. |
| Replay the case to its first unanswered request. | A local assistant can resume without a server or a running timeout. Check the actual request and step when adding a reply. A stale reply can still name an allowed target. |
| Label scripted turns **wording not checked**. | A scripted call can choose the wrong hive regardless of the sentence. Test ambiguous and named targets separately with the live model, including reversed declaration order. |

Keep the oversize guard and existing recovery. The largest opening request does not bound future discoveries, changed vocabulary or accumulated results. Reassess optional instruction changes, alias pruning, handling of invalid IDs and repeated conditions after measuring the simpler baseline. Keep one-request choice narration and skip a dedicated browser playback feature. Reuse cases for browser checks. No implementation is authorized by this review.

**Independent recheck.** The architecture reviewer checked the revised plan against the callable loop. A now distinguishes constructed requests from sent requests, captures rulings even when no further request follows, covers the structured reply to a numbered choice and checks a stale assistant reply after rewinding to identical inputs.
