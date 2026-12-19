# The Last Tram · Local playtest notes

**In progress.** The local game runs in a browser. The backend can use a scripted Game Master or call Gemini through Turn Zero with local development credentials. No hosted game or production change is part of these results.

Local checkpoint `e3b5c22` passed type checks, the production build and 25 offline tests. The live tests used synthetic inputs and a local game server. A person playing on the same computer can use the live server while it runs.

## What we measured

One synthetic run per row. Each used the same 17-command detour, including an unpaid ring, an early boarding attempt, dropping and retrieving the token in both rooms, and a trip away from the platform between paid rings. All three finished. The model reported `gemini-3.8-flash`. Requests specified low thinking. Responses did not independently confirm the applied effort.

| Path | Model calls | Median turn | Slowest turn | Time across turns |
| --- | ---: | ---: | ---: | ---: |
| Interpret and narrate with Gemini | 34 | 3.05 s | 4.92 s | 56.35 s |
| Interpret with Gemini and use authored routine replies | 17 | 1.77 s | 7.64 s | 41.70 s |
| Also resolve selected exact commands locally | 11 | 1.54 s | 6.75 s | 28.03 s |

The first row sums measured model-call time per command. The other rows measure engine turns including local processing. These samples exclude browser and hosted storage latency. Prompts evolved during the experiment. The measurements support further comparison, not a final choice of model strategy.

## Giving the narrator the result

The interpreter proposes a move. The engine resolves it and prepares an updated scene, a result such as `blocked`, the reason, and the current facts about the fare and boarding. The narrator can supply a short reaction. The engine retains the exact consequence for gameplay actions, even if a model call fails. This replaced a vocabulary filter that had thrown out a perfectly good joke because it included “you can.”

The two-call experiment below used one synthetic run of each script with Flash. The scripts ran concurrently. Times include local processing but exclude the browser and database. Phase times are totals for each run. All 40 turns returned without retry. The four playable routes ended in victory. Conversation alone left the game unchanged.

| Script | Turns | Median | Slowest | Interpretation | Narration |
| --- | ---: | ---: | ---: | ---: | ---: |
| Direct | 6 | 3.53 s | 4.51 s | 11.75 s | 10.34 s |
| Detour | 17 | 3.33 s | 6.49 s | 31.35 s | 30.05 s |
| Pay in the wrong room and board early | 7 | 2.97 s | 8.95 s | 17.25 s | 10.60 s |
| Questions, quoted speech and a real payment | 8 | 4.47 s | 6.20 s | 19.72 s | 15.68 s |
| Conversation | 2 | 4.20 s | 4.63 s | 4.77 s | 3.62 s |

The narrator understood the failed payment in this sample. A separate test deliberately supplied a contradictory sentence alongside the correct result tag. Comparing tags catches a mislabeled reply, but cannot establish that free prose agrees with it.

In a separate 12-case interpretation check, Gemini substituted the token for a credit card and treated “Use it” as consent to pay. The engine now checks explicitly named payment methods and asks for clarification when “Use it” could refer to two controls. Both cases passed on retest. Four other interpretation requests hit the 12-second deadline and passed when retried separately. Keep checking unfamiliar phrasing.

| Quality | Assessment | Example |
| --- | --- | --- |
| Comprehension | Revise | Four ways to pay worked, but the two original errors above required safeguards. |
| Atmosphere | Revise | The voice made a good joke about gravity but invented an old bridge. |
| Continuity | Revise | The engine remembered a paid ring across rooms. A narrator improvised a gear on the token despite the authored tram emblem. |
| Fair feedback | Revise | The failed payment was clear. Free narration sometimes gave unsolicited advice about the next move. |

## Narrator comparison

Five identical synthetic situations per requested model, using the scripted interpreter. A standalone experiment gave each model up to 28 seconds and 2,048 output tokens for a narration. The game allows 12 seconds and 512 tokens per call. Successful responses reported the requested model. The median below covers completed replies only.

| Model | Completed | Median narration | Observation |
| --- | ---: | ---: | --- |
| Gemini 3.8 Flash | 5/5 | 2.29 s | All five completed within the game deadline. Some jokes leaned on invented details. |
| Gemini 4 Neon | 5/5 | 5.16 s | Strong follow-up about swiping a credit card across the gorge. One reply took 25.12 seconds. |
| Gemini 4 Carbon | 3/5 | 2.79 s | A sharp reply about stock options freezing on the mountain. Two requests exceeded 28 seconds. |

Keep Flash for now. This is a small writing sample. It does not establish that switching models would improve the whole game. Turn Zero reported monthly AI spend across concurrent tests. Individual model and timeout charges could not be separated reliably.

## What changed after testing

- Gemini initially interpreted “Could I pay?” as an instruction to spend the token. The engine now checks for questions, conditions and reported speech before applying a proposed action. The live comparison kept the token through the three non-actions and spent it on “Pay now.”
- The offline interpreter treated “put token on the floor” as payment. An independent review reproduced it. The corrected action drops the token, and a regression test picks it up again.
- Separate browser cookies keep scripted and live local sessions independent. A call limit now leaves the transcript available without asking the player to retry a costly request.
- The first phone layout pushed the prompt off screen. A compact sticky notes panel keeps the objective, exits and inventory available while the transcript scrolls.
- The local Gemini server accepts the same machine without a tester code. The hosted development handler still requires an invitation. The Send button shows a spinner while waiting and three dots for reduced motion. Delayed success, failure and retry were checked in a separate browser.
- Both local modes run the hosted PostgreSQL adapter against a temporary PGlite socket. Tests cover migrations, rollback, the shared call counter, a duplicate request, victory and restart. The lightweight memory store remains useful for deliberately injected failures and clock changes.

## Remaining evidence

Check the [plan](PLAN.md) before declaring Step 1 complete. Hosted database transactions, timeout behavior across workers and private access still need verification. The voice and consistency of improvised replies need more playtesting. Observe two newcomers without giving away the solution. Record the final implementation commit and evaluation here at completion.
