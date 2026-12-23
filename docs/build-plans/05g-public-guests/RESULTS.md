# 05G · Public guest play

Implementation `22e237a` integrates the Classic and Thinking guest handlers, shared menu and search files. Production version 4 serves the six approved games. Guests can start both engines without signing in. The hosted model credential is still pending. A successful opening exercises storage and the catalog. It does not test a Game Master response.

## What passed

- Both TypeScript checks, the production build and 882 offline tests passed. An isolated PostgreSQL store exercised compressed saves, the shared call cap and concurrent reservations.
- The live site's HTML, catalog, search files, covers and compiled assets matched the release files. The health endpoint responded successfully.
- A test guest started the illustrated Dragon adventure and the original text-only Cave. Chrome loaded six playable menu entries and resumed the Dragon opening. The scene loaded with the guest cookie. The same image request without the cookie returned 404.
- With both services simulated offline at 390 and 1,440 pixels, each heading had its own message and retry button. All six covers remained visible. A failed retry left the control available. Recovery restored the menu actions and cleared both notices.

## Lessons and remaining check

The first release could show static listings while game storage failed. Allow the two configured browser origins and load private assets when the server module starts. Moving PostgreSQL's statement timeout from connection startup to the transaction restored both game openings. Keep the client deadline as well. Check an actual start and resume after changes to the database adapter, since a successful health check can miss this failure.

After the gateway credential is available, submit one approved test move per engine and confirm each result survives refresh without a repeated request. Watch model usage and the shared spending guard. Keep the existing database and migrations on rollback. See [the guest play decision](../../decisions/053-guest-play.md).
