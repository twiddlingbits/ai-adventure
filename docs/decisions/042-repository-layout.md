# 042 · Organize both modes by responsibility

**Accepted.** Classic and Thinking are both under active development. Keeping all of Thinking in a temporary directory mixed runtime code, browser assets, test cases and developer commands. Finding the equivalent Classic implementation required a different search for every task.

Use `<area>/<mode>/` for engines, backends, clients, scripts, tests, adventures and author guides. Use `shared/` for code, assets or checks used across modes. Create a directory only when it has contents. The hosting platform's route entries stay in `backend/functions/`. Keep shared requirements and parallel mode guides under `docs/`. Retain decisions and build evidence in chronological order.

Adventures have a second boundary inside their mode, `test/` or `catalog/`. Only explicitly selected stories can run. Thinking stays out of the hosted build. This supersedes the temporary placement in [041](041-paired-thinking.md) and preserves its access and privacy rules.

Verify with the offline suite, both local entry points, the packaged file list and the rendered author guides. Keep the [repository map](../../README.md) current when adding a new area.

[056](056-package-interfaces.md) updates the folder layout and the public package boundary for three independent repositories.
