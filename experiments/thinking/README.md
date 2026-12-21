# Play The Bell in the Fog

The Game Master reads one short Markdown adventure every time you speak. Play in a local terminal. You have to get someone home across a bridge. Ask questions, make a promise or try a solution of your own.

## Start a game

From the project root with Node 24, use one of these commands. **Each move makes paid requests to OpenAI.** Use only made-up details. The model receives your input, the complete private module, this game's notebook and the last two exchanges. The player sees only the opening and replies. As in any model-led test, a reply might give away a secret.

```powershell
node --env-file=backend/.env experiments/thinking/play.mjs terra
node --env-file=backend/.env experiments/thinking/play.mjs astra
```

Type a move and press Enter. Use `:undo` to rewind the last notebook change or ending, `:restart` to begin again, and `:quit` to leave. These commands are local. There is no disk save. A failed move leaves your place unchanged. Play one command at a time. The trial caps each run at 100 moves. Check your balance before retrying a provider failure.

The default replaces a short notebook in one reply. Append `edit` to either command to compare a tool that changes a single passage, reads it back and then narrates. This often costs an extra request. Both modes let the model judge what happened.

Paid runs use the backend OpenAI key and the existing project ledger at `.local-saves/openai.sqlite`. This specific trial requires that ledger with at least the original $7.793772 already recorded and refuses reservations above a cumulative $9.874114. It can stop earlier if the next request's maximum cost will not fit. Never reset the ledger. A fresh clone can run the offline checks below.

## Repeat the experiment

No key, provider calls or existing saves are required for these checks.

```powershell
node --test tests/thinking*.test.mjs
```

The [plan](../../docs/build-plans/04a-thinking-experiment/PLAN.md) contains spoilers. Use the paid commands below only for an authorized evaluation with enough room on the meter. Substitute `astra` to compare. These commands print synthetic private notes, model text and usage receipts to standard output. Keep the output private and outside Git. Never substitute human transcripts.

```powershell
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra normal rewrite
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra normal edit improvised
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra followup rewrite claim witness name
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra stress rewrite
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra stress edit
```

The normal group tests two solutions, counterexamples and what the cast knows. The follow-up introduces a new name missing from the adventure and asks different witnesses about it. The stress group supplies a deliberately long notebook. Each line is a JSON record. Check `category` for failed attempts, `intact` for unchanged claim codes and `outcome` for the declared ending. Read the notes and reply against the rubric. An accepted response only proves that its shape was valid. A charge marked `reserved` means the full allowance for that request remains on the meter because no usable receipt was available.
