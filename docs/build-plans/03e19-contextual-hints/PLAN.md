# 3E.19 · AI-generated contextual hints

[Requirements](../../../GAME_REQUIREMENTS.md#3e19-ai-generated-contextual-hints) · [Decision 035](../../decisions/035-contextual-hints.md) · [Timing](../../architecture/execution-lifecycle.md)

Start from `a392f67`. Review the plan independently before coding. This is a Classic experiment. Use the current Terra adapter for private synthetic comparisons. No deployment. Do not change goal selection, normal descriptions, refusal semantics or the lifecycle.

## A. Give authors one input

Format 24 replaces top-level `hints` and its topic selector with optional `gmSolution` on each objective. A list of 1–16 nonblank strings, each up to 300 characters, describes steps and alternative methods in plain language. Keep this out of public objectives, interaction schemas and ordinary briefings. Validate old drafts at load. Start fresh runs. Migrate all ten games, the starter and fixtures. Compare with pre-change behavior in a clean detached checkout. Keep old evidence as history, with no runtime compatibility layer.

Example for a short puzzle:

```json
{"id":"main","text":"Bring the kite back","gmSolution":["Pick up the kite.","Slide the gate bolt and return south with the kite."]}
```

## B. Separate the request

Use HINT for direct requests, the existing `game_control` hint for natural language, and a brief spoiler-free choice of commands or puzzle help for bare HELP. Do not let a quote, mixed order or model-issued confirmation reveal the solution. No new natural language parser. The normal tool call ends the conversation, without returning an outline to the caller. Then invoke an optional Game Master hint writer once, via dependency injection. No provider code in engine. If there is no eligible outline or no writer, say how to get unstuck without claiming help was delivered.

Use the same objective visibility logic as the public view. Supply the current scene and inventory, known discoveries, eligible objective texts and whole outlines, current question, the latest public hints and at most the last three exchanges already present. Include recent failed attempts naturally. Do not compute a relevant subset of solution steps. No extra player logging. Limit prompt size and charge each request, including failures, through existing budgets. Separate system message, no tools or previous request ID, no shared conversation, no raw diagnostic body. Treat player text and adventure content as data. Refuse output containing tool calls or malformed text. A failed or over-limit answer gives no progress, no phantom hint and no automatic re-execution.

## C. Control spoilers and progress

First request gives a gentle nudge. A repeated request before play resumes can be more specific and then offer HINT SOLUTION. Only the literal command while offered permits an immediate answer. HINT CANCEL and further play dismiss the offer. When the player moves, give previous hints to the writer to avoid repeating advice. Keep delivered text in a bounded journal and preserve existing save, resume, retry and undo semantics. No timers, discovery, puzzle action, automatic solution or surprise model calls after a failure. Offer HINT after three qualifying refusals of one authored interaction, using existing rejection and parameter evidence, without a second puzzle definition.

## D. Compare and review

- Use local substitutes to test natural and direct requests, questions, quotes, clarification, repeated requests and cancellation, stale confirmation, private and optional goals, cost and failure paths, no tools, capacity, journal, retry, two sessions, undo and no leakage into the following request. Update authored tests, references, recorded fixtures, author docs and player instructions. Preserve full winning routes.
- Save the old replies for synthetic situations using the old engine as a comparison, outside the game. Match a paid tram, an unread inscription, a crossing, a rhythm before and after discovery, a cricket after travel and a separate adventure. Use local tests for both transports and live Terra where credentials and meter allow. Cap the initial synthetic run at 36 outbound calls. Report actual samples, latency, estimated cost, actionable advice, repeat behavior and spoilers separately. Compare author text size and explicitly identify cases without an old hint. Do not add a selectable hint bank.
- Review integration independently. Fix reproducible regressions. Gate on model isolation, exact confirmation and no mechanical side effects. A live spoiler or incorrect hint requires prompt or context review and another sample. Do not present small samples as proof of safety. Run `npm run check`, `npm run docs:build` and `npm test`. Record evidence, deviations, commits and remaining limitations in RESULTS.

## Independent review decisions

The ordinary interpreter and private writer share the six-request, 25-second turn allowance. Limit the private request to one completion. A clarification from the writer is a question, never a journal entry or progress. Use a small tagged result (nudge, clue, clarification or solution). Only the engine permits confirmation. When the player switches puzzles the writer starts gently again. Continuing to play or asking a different question clears the live offer, and the offer is scoped to the original location. Keep the most recent 24 delivered entries in the journal and send at most the last four. Eligibility comes from the public objective view. The writer never receives model tools, hidden state dumps or arbitrary access to the adventure file. The hint command remains a free control under the approved lifecycle. Independent Classic acceptance follows this step.
