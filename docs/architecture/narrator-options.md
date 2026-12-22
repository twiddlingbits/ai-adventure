# Which decisions should the Game Master make?

Historical discussion of format 24 after [the contextual hint experiment](../build-plans/03e19-contextual-hints/RESULTS.md). For the adopted format 25 changes see [Decision 036](../decisions/036-classic-language.md). The JSON examples show excerpts, omitting unrelated fields.

A useful test for each field is whether two reasonable tellings of the same event could both be correct. The narrator can choose between them. If the choice changes the world, reveals a clue, consumes a turn or determines a win, the adventure and engine still need an explicit rule.

## 1. Keep the player's purpose steady

Six of the eleven files reviewed (ten adventures and the starter) use 11 conditional objective lines altogether. Some just repeat the action that remains. Others do real work for the player. Take the tram.

```json
{
  "id": "main",
  "text": "Call and board the last tram",
  "when": [
    {"if": {"bell.ringCount": {">=": "threshold"}}, "text": "Board the tram"}
  ],
  "won": "Journey complete"
}
```

**Proposal** — Delete `when` from the format. Keep the original goal on the screen and let a confirmed arrival carry the news.

```json
{
  "id": "main",
  "text": "Call and board the last tram",
  "won": "Journey complete"
}
```

The board action still wins. No extra model call, generated status field or alternate progress syntax. Leave the private `gmSolution` and optional objective rules alone. A player who asks “What's left?” can get a natural answer using the public goal and current facts.

The cave is a stronger test. The hut already says that signing the register ends the expedition when the player brings back the stone. Preserve that fact on arrival and on LOOK. Use a goal that still makes sense after the return.

```json
{"id":"main","text":"Bring the sunstone home and sign the survey register"}
```

In Bees the current objective can say “Tell the bees that Tam has died.” The premise already tells the player that much. Put the whole purpose in the stable goal. Leave the precise custom in the almanac.

```json
{"id":"main","text":"Bring Tam’s bees home and tell them he has died"}
```

**Decision test** — Start players with a resumed save at the hut, after housing the swarm in each hive, and after paying the ferryman. Can they explain what remains, which activities are optional and what will end play? Check with a failed narration request too. If removing a branch loses a necessary observation, supply it where the player perceives it. Do not rebuild the objective table in scene descriptions.

## 2. Replace interaction synonym lists with meaning

Across the ten games, 34 interactions supply 211 aliases. In the cave, `pour` alone lists 20 phrases, including these examples.

```json
{"verb":"pour","targetId":"flask","aliases":["refill","refuel","refill lamp","refill the lamp","use oil"]}
```

Try removing the entire interaction alias field. Use the existing action meaning to distinguish two plausible actions.

```json
{
  "verb":"pour",
  "targetId":"flask",
  "gmActionMeaning":"Refill the lamp from the carried oil flask. Use this only when the player means the flask."
}
```

Keep the target, fuel checks and consequences. The engine still decides whether the flask is in hand or empty. Object and route aliases have separate jobs, including selecting a numbered alternative by name and matching direct movement. Removing the word “south” from an object in the cave can even change whether a direction bypasses interpretation.

**Decision test** — Compare live paraphrases, misspellings, two possible oil sources, two hives and the wrong tool. A recorded action replay only proves what happens once the model has chosen. Measure wrong actions and needless questions before measuring prompt size.

## 3. Use facts for questions about possibilities

The tram's token and signal box both carry the same observation. The box currently includes this entry.

```json
{"possibility":[{"if":{"reachable":"token"},"text":"The slot and token look about the same size."}]}
```

Try one ordinary public detail on the platform, visible only when the comparison is possible.

```json
{"details":[{"if":[{"reachable":"token"},{"reachable":"box"}],"text":"The round brass slot and the token look about the same size."}]}
```

Terra can answer “Would that fit?” from that observation without attempting payment. A scene detail makes the comparison visible earlier. If that gives away too much, place the evidence in examination instead. An alternative is to describe the dimensions independently. Never expose the hidden payment rule. The bench's “Can I sit?” answer can use the visible route and current position.

**Decision test** — Compare LOOK, examining each object, asking a hypothetical and actually paying. Check the time and inventory. Keep deliberate clues discoverable at the intended moment.

## 4. Let one voice handle conversation

The tram has a second voice and a fixed prefix alongside its ordinary `gmVoice`.

```json
{"banter":{"gmVoice":"An unseen heckler across the ravine. A wry retort, never a helpful attendant.","prefix":"A distant voice calls back"}}
```

Try folding the intent into the existing voice.

```json
{"gmVoice":"Dry, observant and brief. Answer straightforward questions plainly. If a traveler jokes across the ravine, an unseen heckler may answer once. Never have the heckler solve a puzzle."}
```

Check which runtime paths actually consume the old fields before deleting them. Test an ordinary inventory question, three jokes, a short follow-up and a refusal. Look for an invented NPC, repeated framing or an unearned clue. Keep exact quotations and critical warnings under engine control.

## 5. Derive routine refusals from the operation

The ferry has two near-identical conditions for absent food. One reads as follows.

```json
{"if":[{"parameters.item":"pear"},{"notCarrying":"pear"}],"text":"You have no pear in hand."}
```

Try deleting both inventory branches and using the existing transfer check. Preserve the rule for what the ferryman accepts.

```json
{
  "blockers":[
    {"if":{"ferryman.paid":true},"text":"The ferryman has already accepted a snack."},
    {"if":{"parameters.item":{"notIn":["pear","bun"]}},"text":"The ferryman considers it, then shakes his head."}
  ],
  "effects":[
    {"type":"moveObject","objectId":"parameters.item","to":{"system":"offstage"}},
    {"type":"set","property":"paid","value":true}
  ]
}
```

The tool result should identify the visible offered item and the failed requirement. Terra can describe the empty hand. Keep a readable engine fallback. Refusal wording alone is insufficient evidence of equivalent behavior. Check the selected item, refusal priority, failed-attempt accounting, time and atomic payment with zero, one and two snacks.

## 6. Test whether the model needs a readiness prediction

No adventure JSON change. Today a briefing entry can include an estimate.

```json
{"verb":"insert","preconditionsMet":false}
```

Compare omitting `preconditionsMet` with retaining it. A target can be visible while the proposed item is wrong. Only the actual call can check those arguments. The model still needs the visible vocabulary, meaning, parameters and refreshed result after each step. Keep all engine checks in both trials.

**Decision test** — Compare wrong-room payment, already paid, missing item, repeated signals and multi-action orders. Reject a change that increases guessed refusals, needless calls or lost steps. A useful piece of context is worth a few more tokens.

## Suggested order

Test interaction aliases independently, then the complete removal of `when`. Separate experiments make regressions attributable. Use the tram and ferry to check the remaining ideas. The current hint results alone establish none of these changes. Keep the execution lifecycle, action rulings, visibility, persistence and victory conditions deterministic.
