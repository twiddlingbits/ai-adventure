# 05G · Public guest play

Implementation `22e237a` integrates the Classic and Thinking guest handlers, shared menu and search files. Version 4 restored guest access to the six approved games. Version 5 includes the public privacy page and page measurement changes in `6e49972`. Guests can start both engines without signing in.

## What passed

- Both TypeScript checks, the production build and 882 offline tests passed. An isolated PostgreSQL store exercised compressed saves, the shared call cap and concurrent reservations.
- The live site's HTML, catalog, search files, covers and compiled assets matched the release files. The health endpoint responded successfully.
- A test guest started the illustrated Dragon adventure and the original text-only Cave. Chrome loaded six playable menu entries and resumed the Dragon opening. The scene loaded with the guest cookie. The same image request without the cookie returned 404.
- With both services simulated offline at 390 and 1,440 pixels, each heading had its own message and retry button. All six covers remained visible. A failed retry left the control available. Recovery restored the menu actions and cleared both notices.
- On version 5, each engine returned a Game Master reply to one live test move through the hosted gateway. The original Cave took 5.5 seconds and Dragon took 8 seconds. Each reload returned exactly one move with the same revision. These are individual observations.
- Both TypeScript checks and all 886 offline tests passed for version 5. All 23 checked static files matched. The analytics endpoint honored Do Not Track and Global Privacy Control, ignored a caller-supplied forwarding address and set a private no-store response. Independent checks matched 8,058 sampled address range boundaries. A local DNS filter blocked direct verification of the custom domain and Analytics Realtime. The assigned hosting address excludes tracking.

## Lessons

The first release could show static listings while game storage failed. Allow the two configured browser origins and load private assets when the server module starts. Moving PostgreSQL's statement timeout from connection startup to the transaction restored both game openings. Keep the client deadline as well. Check an actual start and resume after changes to the database adapter, since a successful health check can miss this failure.

When the gateway changes, test a move in each engine and verify the saved revision after refresh. Watch model usage and the shared spending guard. Keep the existing database and migrations on rollback. See [the guest play decision](../../decisions/053-guest-play.md) and [the analytics data refresh instructions](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/backend/shared/analytics.md).
