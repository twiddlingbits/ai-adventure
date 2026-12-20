# 3E.8 · Conditional action results

Implemented in `3517faf` and `4d19b64`. See the [plan](PLAN.md) and [decision 023](../../decisions/023-conditional-results.md). Format 10 starts fresh games.

## What changed

All eight games and the starter use a sibling `onSuccess` for state-changing actions. The engine picks one observation after changes and costs. The player can ring twice to summon the tram, ring again without another arrival, or try the bell before paying. Repetition rules are explicit blockers. A tool receipt includes the number of repetitions actually performed. Format 10 also introduced dotted counter reads and retained `justCompleted` for an arrival on this action.

The guide demonstrates that field order inside an entry makes no difference, while the first matching entry ends the search. The Tram walkthrough uses the recorded Terra calls and player replies with the locally replayed results. The original recording remains intact.

## Verification and lessons

- The independent plan review added last-fuel timing, invalid empty tests and private shared totals. Implementation review found that an item already in a reachable open container could be deposited there again. The engine now blocks the second deposit. Assertions on recorded receipts run outside the transport failure handler. A follow-up review identified and verified fixes for a renamed test counter and a guide command.
- Replayed 82 turns from the starter, Bees, Tram and Last Proof. State, player replies, scenes, briefings, hints and journals matched format 9. Ten actions now report one observation and a separate count. The model instructions describe the new field. After the dotted reads change all 82 format 10 traces matched byte for byte.
- Type checks, all 406 offline tests and the five-page author guide build passed. The served format reference, Tram page and starter were checked. An intermittent Windows staging rename succeeded on retry. No paid model calls or deployment.
