# Independent Classic author and runtime review

Reviewed `1dbf3554e806d8044e3650571dbda2b13892b428` with Node 24.18.0. A clean archive in a private temporary directory supplied the authoring guide, runner and runtime. I wrote [the first-pass findings](PASS-1.md) before opening runtime code or previous work. Each provider result below comes from the real adapter with an offline recorded transport.

**Verdict.** The current guide and offline runner were sufficient to write and revise a small original Classic game without changes to the engine. Two winning methods survived the revision. I would require equivalent action forms to produce the same play before expanding Adaptive and make the model-context examples accurate on both narration paths. Human play and live language evaluation remain separate acceptance checks.

## Pass 1

*Salt on the Horn* is a four-location fog warning adventure. The keeper can seat a brass reed for the air drive or seat an iron weight for the emergency striker. Pulling the lever before either setup blocks. The optional station entry persists on departure and return. Removing the seated reed makes the lever fail, and both undo and replacing the reed give the player a way to recover. The emergency case wins without the log entry.

The significant revision requires closing the hatch for the reed to hold pressure. The old reed case fails at entry 10 with `expected true, got false`. The revised reed case verifies why it failed and then closes the hatch before sounding. The weight route still works with the hatch open. Both variants passed all four cases, 29 first-version entries and 32 revised entries. The original and revised adventures, cases, [predetermined criteria](ACCEPTANCE.md) and [revision diff](REVISION.diff) are included.

The best counterevidence to a broad usability claim is that I authored my own cases, used a tiny untimed world, and already understood JSON and compact tests. The tests selected the actions for me. There was no unaided exploration, live language or timed player trial. This shows the game is feasible from the docs and that one substantial revision works. It cannot establish whether a novice discovers both approaches in 5–10 minutes or whether an AI Game Master independently understands the same commands. A custom implementation could express the two permitted drives with fewer lines. I did not build a matched custom version or measure that comparison. The reusable engine supplied placement, visibility, portable objects, undo, built-in actions, two adapter formats and a replay interface with no story-specific code.

## Pass 2 findings, ordered by impact

1. **High — one authored relocation changes control flow solely by spelling.** Point a fixed object at its current room, then queue an independent move. A single `effect` blocks with “It is already there” and leaves the player on the deck. A one-entry `effects` list reports “It is already set that way” as an observation and then walks south to the office. The two spellings should give the same obstacle, stop and current room. The distinction comes from testing `action.effect` in the object placement planner, then returning an observation for an empty group. This independently reproduces the issue in the acceptance decision. It is observable with the simulated command “Slide the horn lever and go south.” Preserve the ability for an actual multi-effect group to succeed when another effect makes progress. Source: `engine/core/game.ts:721`, `:757`, `:822`, `:1487`; `docs/architecture/execution-lifecycle.md:42`; `docs/decisions/038-classic-acceptance.md:9`.
2. **Medium — the guide’s narration guidance table misses a default shortcut behavior.** Tag a route and its destination with distinct `gmNarrationGuidance` values. Walking that route as a tool call includes both markers in the result, for OpenAI and Gemini. In a separate variant where bare “north” wins, the resolved engine action still has both markers, but the only provider request contains neither. Both successful shortcut requests expose zero tools. The reference says the route note reaches the narrator on lit arrival. In default world shortcut narration only the experiment-oriented `guided` style sends this field. Both paths preserve the public ending and the resolved victory. The mismatch affects authors’ ability to shape narration. Describe the distinction before using guidance for Adaptive. Source: `authoring/FORMAT.md:943`–`:957`; `backend/ai/gemini.ts:46`–`:53`; `backend/ai/briefing.ts:84`–`:104`; `backend/ai/callable.ts:202`.
3. **Medium-low — “inventory view” in the guide means opening object records.** In a synthetic crowded room with 22 visible carried tools, the measured opening was 6,780 characters on both adapters after trimming. Its briefing exposed zero held object records, but its target enum included all 22 IDs. The next `look` receipt restored the full 22 object records with `inventoryComplete:true`, without an inspect call. This is consistent with an opening-only prompt limit and separate complete action schema, but the reference omits both distinctions. Show the envelope as three parts in the author guide: opening JSON, latest receipt and current tool declaration. The crowded case stayed within the wire budget. I did not establish a live failure, and removing choices would change what the model can request. Source: `authoring/FORMAT.md:320`; `authoring/ENGINE.md:149`–`:151`; `backend/ai/briefing.ts:57`–`:80`; `backend/ai/callable.ts:75`–`:79`, `:202`, `:338`–`:348`.
4. **Low — a useful author technique has a prerequisite that is easy to miss.** The loader gives a precise error when an ending-only action includes its own `onSuccess`. The reference documents the restriction under conditional results and gives ending examples using a property change. Link a complete effect-free interaction and ending directly from the endings section. That would have saved the first failed author run. Source: `authoring/FORMAT.md:474`, `:563`–`:570`; `engine/format/adventure.ts:1272`. A separate copy flaw appears in the actual first-run emergency transcript: “You see a iron weight.” The code prepends `a` and lowercases the given name. A neutral fallback like “You see: Iron weight.” would handle vowel words, plurals and authored capitalization without linguistic heuristics. Source: `engine/core/game.ts:587`.

## Runtime capabilities and guide checks

- The guide correctly describes placement as the source of truth. No extra “loaded” property was necessary, and the same actual position determined transfer, blocked attempts, display and recovery. At least one mechanic is available with less duplicated prose than the quickstart demonstrates. A fixed object can reuse a conditional location line via `details[].about`; a probe verified the same log entry on look and examination. The field is already in the reference and is worth surfacing near the first starter example. Source: `authoring/FORMAT.md:367`.
- There is a briefing feature missing from the author explanations of remote blockers. The same unique remote verb sends an exact `remoteRefusalsWithoutCall` line in a plain, empty-inventory opening and a verb-only attempt instruction when the player carries an unrelated object. I observed both with the stock adapter and the same authored blocker. Documentation can explain why a visible refusal can arrive without a call and when to expect an explicit ruling. A model’s choice to follow these instructions was not tested. Retain the distinction unless a future design verifies equivalent timing, progress and visible output. Source: `authoring/FORMAT.md:417`; `authoring/ENGINE.md:81`; `engine/core/game.ts:892`–`:917`; `backend/ai/briefing.ts:43`–`:68`.
- The captured compound request confirms the guide’s most important context claim. Both adapters retained the opening and all three rulings, with a refreshed full briefing only on the latest movement result. Each earlier receipt kept observations and guidance. The initial known-clue list was empty. The engine did not need a new tool to close the hatch, and the repeated wording in the rule revision largely corresponds to different audiences. Keeping the clue, current observation, private hint and rule in different fields lets them show up at different moments. Sharing the public prose removes the duplicate while preserving deterministic rule checks.

## Recommended simplifications and examples

Before Adaptive, resolve the equivalent one-effect forms at the planning boundary and verify the stop in a compound playturn. Use the same singleton semantics for either of these adventure fragments.

```json
{"effect":{"type":"moveObject","objectId":"lever","to":{"location":"deck"}}}
```

```json
{"effects":[{"type":"moveObject","objectId":"lever","to":{"location":"deck"}}]}
```

Keep explicit action rulings, mandatory stops, separate live language checks, the private solution field and current placement checks. Remove duplicate public status text where its audience and conditions coincide. In the log example, replace the separate location detail and object status with one shared detail. This was verified in the private probe with the old status left present so the extra copy was easy to observe. Deleting the old status is a proposed author cleanup.

```json
{"details":[{"if":{"log.recorded":true},"text":"The station log carries your fog reading."}]}
{"status":[{"if":{"log.recorded":true},"text":"The station log carries your fog reading."}]}
```

```json
{"details":[{"about":"log","if":{"log.recorded":true},"text":"The station log carries your fog reading."}]}
```

Document the two narration paths now. Consider consistent propagation of optional guidance later if a comparison shows a player-visible improvement. Leave budget heuristics and target declaration changes for evidence of actual crowded-scene failures. Preserve authored obstacle language and the exact outcome checks.

## Reproduction and limits

See [run instructions](REPRODUCE.md), [runtime probe](probes/runtime.mjs), [captured results](probes/runtime.json) and 26 passing targeted existing tests listed in the reproduction instructions. No runtime source changed. No dependency install, hosted test, live model, saved game, server or browser was needed. Full build, catalog replays, request-limit failure, paraphrase selection, clue fairness and tone are untested in this independent exercise.
