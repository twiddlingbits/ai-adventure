# 046 · Thinking browser moves

Accepted for local Thinking play. Extends [045](045-illustrated-thinking.md).

## Intent

Let players try an idea with two objects without giving away solutions. Recognize their successes and reduce the wait for a ruling. Keep the Game Master responsible for judging each attempt.

## Decision

Treat a drop onto another object and the **Use on…** picker as two ways to type “Use X on Y”. Use the current public names. The hovered object takes precedence over the surrounding section. Previewing and cancelling are local. Submitting goes through the normal move path once. A list of permitted combinations would disclose solutions and prevent improvisation.

Keep a compact list of every known exit even if the painting has doors. A route may be behind the player or visible only on a discovery.

Let the Game Master record new puzzle successes with the illustrated reply. Keep each short label on the move that earned it. Reuse the existing transcript and undo history. No new request, puzzle definitions or authoritative score are needed. Recognition and paraphrased duplicates depend on model judgment.

Start Thinking browser games with Fast mode enabled. The player can change it independently of reasoning effort. Keep the initial selection for repairs and retries. [OpenAI Fast mode](https://developers.openai.com/api/docs/guides/fast-mode) can fall back to Standard. For the selected Astra and Terra models, [Fast rates](https://developers.openai.com/api/docs/pricing) are twice Standard. Reserve at the requested rate and settle at the served rate. Leave Classic and terminal play unchanged.

## Check

Try a useful and an ineffective pair, a cancelled drag, the keyboard picker and a failed request with a draft. Reopen the game and undo a solution. Check Fast and Standard receipts, downgrades, rejected reservations and retry identity. Verify both themes, including routes on the reverse painting.
