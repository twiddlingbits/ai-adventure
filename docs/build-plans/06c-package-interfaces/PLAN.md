# 06C · Public package interfaces

1. Keep the two engines independent. Give example stories, the player, game server and toolkit clear homes. Preserve story identities, saves, rules and the execution lifecycle.
2. Build a single npm package with JavaScript and TypeScript interfaces. Keep the existing CLI and engine imports. Test the browser entry points through the website and both games through the desktop check.
3. Give the toolkit sole ownership of the optional PostgreSQL adapter and migrations. Use the public interfaces in Take a Lantern and eliminate staging of toolkit sources. Keep website routes, access checks, billing limits and release policy in that repository.
4. Validate standalone and full engine checkouts, packed installs, browser assets, the website with a disposable database, and catalog validation. Review the exact npm artifact and publish through the owner-approved flow. Verify public installation and both consumer pins. Website deployment is separate.

Use an in-process Electron protocol and verify a move in each starter survives a PGlite restart. Keep HTML generation in Take a Lantern. Verify that the site builds its author pages and footer from the installed npm release without an engine checkout.

The owner also approved contributor and agent release rules across all three repositories, a paired GitHub Release and live deployment for this version after npm verification. Keep pushes and tests free of publishing credentials.
