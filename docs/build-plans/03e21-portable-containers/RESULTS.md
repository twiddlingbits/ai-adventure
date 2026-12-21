# 3E.21 · Portable containers

[Reviewed plan](PLAN.md) · [Decision 037](../../decisions/037-portable-containers.md) · Baseline `36feddb` · Plan `35e20bb` · Implementation `a54d678`

## What changed

In *Telling the Bees*, the swarm used to stay in hand when the player dropped the basket. It now occupies one position inside the portable basket. The player can gather it with either take or put. The same pickup checks apply once. The narrow gap stops someone carrying the loaded basket in either direction. Putting the bees into a hive empties the basket. Returning them from the painted hive requires the basket in hand.

All ten adventures and the starter use format 26 and need fresh games. The basket was the only story object that needed a new container. The flashlight test now holds its battery directly. A separate jewelry box fixture exercises portable lids, so the Customs Shed’s fixed chest and puzzle remain unchanged. A visible child can be examined without being held. Opaque lids, glass, reach and darkness continue to govern what the player can see and move.

## Evidence

- Both TypeScript checks passed. The author guide passed tzDocs checks and built five pages. All 605 offline tests passed with no skips. Coverage includes recovery, wrong placements, both gap directions, stale actions, consequences, and save, restore and undo.
- Compared 14 recorded cases through two local provider substitutes, covering 246 turns. Across both substitutes, only 20 snapshots in the three Bees paths changed. Replacing the old held swarm with the inside placement in the baseline made every state, outcome and recorded action agree. Six other winning routes matched over another 41 turns.
- GPT-6.1 Terra passed 12/12 portable-container trials twice and 12/12 wording trials. The runs used 23, 23 and 24 requests respectively. Estimated total cost was $0.138 across 70 requests, including caching. No fallback occurred. These synthetic trials check a sample of model behavior. They do not establish that every phrasing will work.
- In the final run, a refused hedge crossing immediately preceded the examination. Terra described the swarm in the basket. It also identified the bees in inventory and after a drop, described an empty basket after transfer, and withheld the ruby until the jewelry box opened. The evaluation checks calls, outcomes and state. A few wording checks flag omissions for human review. They never rewrite player replies.

To rerun with a configured, metered account, use `node --env-file=backend/.env scripts/check-language.mjs containers` and repeat with `wording`. The ordinary `npm test` suite works offline.

## Review and limits

The independent plan review separated a return from one-way storage from a custom deposit. Independent implementation review reproduced three problems. Direct transfers could skip a pickup consequence, a designated pickup could ignore the container’s success observation, and dropping a loaded basket could produce an impossible instruction to hold the swarm loose. All three received regression tests and independent verification.

The scope stayed at one level of containment. No new timing phase, callable tool, public protocol or production release was needed. Lock and equipment design remain separate questions under project idea 6. An abbreviated inventory can still mention publicly visible targets through action choices or focus. Closed, concealed items remain outside those choices.
