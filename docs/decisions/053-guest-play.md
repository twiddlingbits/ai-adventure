# 053 · Hosted guest play

The owner opened the approved catalog to guests. This supersedes the production pause in [011](011-provider-turns.md). The separate invitation-only development path remains.

Use separate secure, HTTP-only host cookies for each engine. Check the browser origin against configured HTTPS origins because the worker URL can be internal. Use a digest of the guest token and an engine prefix for storage keys. PostgreSQL serializes changes. Compress repeated save frames, keep revisions and recovery receipts, and expire dormant records after 30 days. Serve an illustration only when the current save permits it.

Public play uses the site's OpenAI key via the declared Turn Zero gateway. Keep local and hosted credentials out of the client. Before switching to the allowance, verify support for OpenAI Responses tool calls, structured output and repeated rounds, then replay both clients. Do not silently switch providers.

The hourly call cap covers both engines. It counts each paid request, including corrections, and bounds requests rather than dollars. Watch the 80 percent warning, denial events and provider spending. Set `PUBLIC_PLAY` to `false` and apply the manifest change by redeploying to pause paid requests while retaining the gateway binding, database and read access. For rollback keep the existing database and its migrations. Secrets must stay in the gateway. Working guest saves and test games must never be included in an upload.

Verify with the [service](../../tests/shared/guest-service.test.mjs) and [package](../../tests/shared/packaging.test.mjs) checks, followed by the authorized production checks.
