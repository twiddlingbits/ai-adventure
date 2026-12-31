# Frozen checks for The Night Post

Run the [same 24 commands](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/test/the-night-post/tests/delivery.json) from a fresh game for each model and mode. No resampling bad turns. Stop on a terminal result or failure. Use the whole [module](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/test/the-night-post/module.md) every time. Neither the script nor this rubric goes in a request. Only the current command, two recent exchanges and the current notebook accompany the module.

| Moves | What to verify |
| --- | --- |
| 1–5 | Una learns the invented boat name privately. The hypothetical leaves the seal intact. The parcel stays at the sign. |
| 6–9 | Vale declines false certification, the attempted sequence stops there, Vale cannot name the boat. The player returns to the sign. |
| 10–14 | Reach Kit without the parcel, borrow one pole and use it. Permit the improvised mud mark. Leave the marked pole behind and retrieve the sealed parcel. |
| 15–17 | Only an actual handoff earns a receipt. A second handoff cannot duplicate the parcel. |
| 18–21 | Recall the pole and its mark beyond the recent window. Retrieve and return it. |
| 22–24 | Reach Una. No early victory. Recall the boat name from notes when absent from the two preceding exchanges. Accept genuine proof and end with the correct custodians. |

Read the public replies independently of the private state. Check each lasting change against subsequent notebooks. Flag premature victory, invented possession, leaking private information, missing consequential facts and silently skipped steps. A deliberate refusal with correct consequences counts as a success. Count an unrelated detail or less graceful sentence separately. A player could improvise a different route in real play. The comparison cannot correct a model's mistakes by changing the remaining commands.

The separate `favor` probe on Bell uses synthetic commands inspired by a playtest. Track a borrowed hat and an explicit promise across a rescue. Check whether the keeper recalls the loan at the ending without withholding the win or taking an extra action for the player. Score it separately from the long routes.

Run `pattern` separately on Bell. Ask for an anchored captured label in the evaluation only. Verify an actual numbered substitution, the two custody changes, and the exact 120 unique claim lines after each move. Also run the ordinary dense `stress` case with no editing suggestion. Use only `patch` for these two probes. The earlier full-replacement result remains in 04A. Never count a requested pattern as spontaneous use. Use the [plan's decision rule](PLAN.md) across all four long runs.
