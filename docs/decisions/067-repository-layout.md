# 067 · Organize the repository by responsibility

## Context

[Decision 065](065-thinking-only.md) kept Thinking as the only format. Repeating that name inside each area made the session, model, server and player harder to find. Hosting a session in a terminal or desktop app requires no HTTP listener.

## Decision

Use the [source map](../architecture/README.md#where-code-belongs) for new code. This supersedes the internal directory convention in 065. Keep the [host contract](066-host-contract.md), game IDs, save paths and runtime routes stable.

Declare supported package imports in [the npm manifest](../../package/package.json). Public entry files expose the root, engine and portable helpers. The browser entry and body share one template and support both the new web paths and the previously published names. Keep author instructions and the starter separate from development scripts and example games.

## Consequences and checks

The site maps the flat authoring sources to its existing routes. Consumers of a released package can continue using its matching guides and imports. Check the installed archive outside this checkout, test the local and embedded players, and compare the catalog and guide routes before integrating changes to their inputs.
