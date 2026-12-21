# 043 · Put the cache boundary before the player's state

Thinking sends the same Game Master instructions and the same adventure on every move. Packaging the adventure and move in one message meant the reusable portion often ended too late. A different command was enough to miss the cache.

Use one explicit breakpoint after the complete module. Send the Game Master instructions first as a developer message. Keep the adventure in a separate user message so it retains its original authority. The request key depends only on those two messages. A prompt or module revision changes the key automatically. The notebook, exchanges, command and any correction come later. Keep `store: false` and send the full context every time.

This is a performance choice. The only record of the game is still the [local session](041-paired-thinking.md). A fresh request, a cache miss or a change of model must work without provider history. Verify the boundary with [request tests](../../tests/thinking/game-master.test.mjs), and verify the benefit with [actual receipts](../build-plans/04d-thinking-cache/PLAN.md). A common key alone does not demonstrate a hit.
