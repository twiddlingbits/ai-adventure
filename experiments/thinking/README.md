# Play a Thinking adventure

In **The Night Post**, a postmistress entrusts you with a private parcel on a rainy night. In **The Bell in the Fog**, someone needs help getting home across a bridge. Play either story in a local terminal. Ask questions, make a promise or try a solution of your own.

## Start a game

From the project root with Node 24, use one of these commands. **Each move makes paid requests to OpenAI.** Use only made-up details. The model receives your input, the complete private module, this game's notebook and the last two exchanges. The player sees only the opening and replies. As in any model-led test, a reply might give away a secret.

```powershell
# The Night Post
node --env-file=backend/.env experiments/thinking/play.mjs astra patch post

# The Bell in the Fog
node --env-file=backend/.env experiments/thinking/play.mjs terra
```

Type a move and press Enter. Use `:undo` to rewind the last notebook change or ending, `:restart` to begin again, and `:quit` to leave. These commands are local. There is no disk save. A failed move leaves your place unchanged. Play one command at a time. The trial caps each run at 100 moves. Check your balance before retrying a provider failure.

The arguments are model (`terra` or `astra`), notebook mode and story (`post` or `bell`). With only a model, you get `rewrite bell` as before.

- `patch` sends the story and a list of edits together. The model can change several facts while leaving the rest untouched. A rejected batch can take one extra request to repair.
- `rewrite` sends the entire new notebook with the story or keeps it unchanged.
- `edit` uses an earlier tool to change one passage and read back the result before narrating. This usually needs a second request.

The model judges what happened in all three. See [one example with two edits](../../docs/architecture/thinking.md#how-a-single-response-updates-several-facts).

Paid rehearsals require the backend OpenAI key and the existing project meter at `.local-saves/openai.sqlite`. The original Bell modes share the 04A ceiling of $9.874114, including at least $7.793772 in earlier usage. All `patch` runs and all Post runs share a separate $2.50 allowance for 04B. They locate the main checkout through Git and require at least the verified 04A close of $9.184259 on the original meter. These are local, cumulative trial limits. A request can stop early if its maximum charge won't fit. Never reset the ledger. A fresh clone can run the offline checks below.

## Repeat the experiment

No key, provider calls or existing saves are required for these checks.

```powershell
node --test tests/thinking*.test.mjs
```

The [plan](../../docs/build-plans/04a-thinking-experiment/PLAN.md) contains spoilers. Use the paid commands below only for an authorized evaluation with enough room on the meter. Substitute `astra` to compare. These commands print synthetic private notes, model text and usage receipts to standard output. Keep the output private and outside Git. Never substitute human transcripts.

```powershell
# 04B
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra post patch
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra post rewrite
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra pattern patch
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra stress patch
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra favor patch

# 04A
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra normal rewrite
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra normal edit improvised
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra followup rewrite claim witness name
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra stress rewrite
node --env-file=backend/.env experiments/thinking/evaluate.mjs terra stress edit
```

For 04B, [score the same 24 moves](../../docs/build-plans/04b-incremental-notebook/CASES.md) on both models and modes. `pattern` asks for a captured label, `stress` leaves the editing method open and `favor` tests an outstanding promise. In patch runs, `batches` shows corrections, operations and accepted regex templates. Keep those private too.

The normal group tests two solutions, counterexamples and what the cast knows. The follow-up introduces a new name missing from the adventure and asks different witnesses about it. The stress group supplies a deliberately long notebook. Each line is a JSON record. Check `category` for failed attempts, `intact` for unchanged claim codes and `outcome` for the declared ending. Read the notes and reply against the rubric. An accepted response only proves that its shape was valid. A charge marked `reserved` means the full allowance for that request remains on the meter because no usable receipt was available.
