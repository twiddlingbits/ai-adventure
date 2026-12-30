# 011 · Keep provider access behind the server

A move can need several model requests. A retry, a quota or a change of provider should never silently change the rules of the game.

Keep the model choice, provider credentials and spending controls on the server. Announce the provider before play. Never silently reroute an unsuccessful request. Count each call, including corrections. Tell the player about service interruptions separately from the Game Master’s account of the scene.

[Thinking](../architecture/thinking.md#optional-tools-during-a-thinking-turn) supersedes the earlier request limits. Tool previews stay private until the response is accepted. Check an interrupted request, a duplicate, an exhausted budget, undo and provider disclosure. Compare the resulting game state, writing quality and actual cost separately. See [hosted guest play](053-guest-play.md).
