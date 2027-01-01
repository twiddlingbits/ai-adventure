# Development workflow

Use this guide with the [project instructions](../AGENTS.md) and [game requirements](../GAME_REQUIREMENTS.md).

## Keep the architecture and history intact

- Keep `engine/` usable without the website, Turn Zero, a network connection or a live model. The game server connects the engine to external services. Pass adventure definitions into the engine. Never hard-code a built-in story in it.
- Use the [source map](architecture/README.md#where-code-belongs) to group code and tests by responsibility. Keep test games under `examples/`. Use the [lantern-games publisher source](local-development.md#test-with-the-published-games) for published games. Run `npm run test:all` with that checkout before a release. Name suites that require it `*.catalog.test.mjs` or `*.catalog.test.ts`. Keep other tests runnable with the engine alone. Keep game changes with the publisher. Use the [UAI Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog) for discovery and submission guidance. Select adventures explicitly on the server. Never publish test games or auto-publish drafts by scanning folders.
- A story’s walkthroughs, test commands and expected results travel in its source folder under `tests/`. Move them with the game when promoting it. Keep reusable runners under `scripts/` and repository checks and tiny synthetic fixtures under the top-level `tests/`. Use the [authoring toolkit](../authoring/README.md#test-your-adventure) to replay a draft without adding it to a menu. Never load executable test code from an adventure folder.
- Keep player-facing code in `player/`, reusable service adapters in `game-server/` and production handlers in the website repository. Keep hidden rules and secrets out of the client bundle. Edit source files, never generated deployment output.
- Keep the player-facing HTTP protocol in `game-server/` and the host contract in `session/`. A future `mobile/` client must be able to use the same backend and turn semantics. Keep browser-specific identity checks at the HTTP boundary.
- Maintain one implementation across steps. Add each plan to `docs/build-plans/NN-short-name/PLAN.md` and update the [index](build-plans/). At completion preserve the plan and add `RESULTS.md` with evidence, deviations, lessons and the implementation commit or tag. Keep both in Git.
- When a decision changes a lasting boundary, read the relevant [decision records](decisions/), document the reason in a new numbered record and update the architecture guide and checks together. Link any superseded decision. Avoid records for routine edits.
- Run `npm run check` and `npm test` after source or build changes. Keep offline playthroughs for every built-in adventure in `npm test`, using local substitutes for external services. Replay earlier games after every engine change. When rewriting an adventure, compare its scenarios before and after the rewrite and document intentional behavior changes.

When reviewing a local playtest, keep the running save database under the sole control of the preview. Use a private, disposable copy for transcript queries. Never connect a second SQL client to the active PGlite database. Keep raw transcripts out of logs, tests and Git.

## Local development and pushes

See [Run AI Adventure Kit from a checkout](local-development.md) for the development server, example builds and catalog tests. Run `npm run test:catalog` for the published Thinking games. The existing release workflow pins an earlier catalog revision. Before releasing the filename change, point the full regression run at a reviewed publisher revision containing the root package.json with uai.listings, every mapped listing (including Classic), and the Thinking games with their media and tests. Change the repository, sparse paths and revision together.

Commit and merge tested work locally. Keep test games and cases in this repository. Do not bump the package for each merge. Push only on the owner's instruction, then verify the intended commits on GitHub. A push runs checks. It never publishes. When unpushed work accumulates, remind the owner at a handoff and report the count.

Use the [package boundary](architecture/README.md#where-code-belongs) to decide where a change belongs. To verify a consumer, install the archive from `npm run toolkit:pack` in an isolated directory. Keep development archives out of shared dependencies and Git.

## One teaching adventure

Use the [Thinking starter](../templates/the-last-ferry/module.aak.md) for the README, first play, authoring lessons and rehearsal. Start with `npx -y ai-adventure-kit create the-last-ferry`. Use `npx aak` from the new folder throughout the guides. Keep one complete worked module in the [RPG guide](../authoring/RPG.md#a-complete-module). The installed package test checks it against the draft. Use excerpts from that same story elsewhere.

Keep the starter prompt in the authoring guide in sync with the README. Take a Lantern reads that prompt and the manual setup from the installed guide. Verify the packed CLI against the temporary registry in `npm run toolkit:test` so the draft installs the candidate itself before publication.

When the starter cannot show a feature, use a small self-contained example. Test runnable snippets from the printed text. Keep published adventures as optional references for advanced topics such as video and narration. Keep other test games and their scenarios in [the source repository](../examples/).

When the starter changes, review the README, guides and [rehearsal](../templates/the-last-ferry/tests/rehearsal.md) together. Run the package checks and give the owner a fresh copy to playtest. Automated checks can verify the files. Playtesting shows whether the Game Master handles the player's choices fairly.

## npm releases

When capabilities change, review [Describing AI Adventure Kit](project-description.md) alongside the GitHub and npm introductions, package description and authoring overview. Check that the installed package includes the current reference and its agent instructions link to it.

A request to release authorizes the release operator to handle the following steps. The owner can review writing and playtests during development. Ordinary pushes, pull requests and tests never publish. Keep release credentials out of normal checks.

First compare the package files with the last verified release. Include shipped Markdown, prompts, browser templates and assets. A new regression test, internal plan or example alone needs no release. Compare the unpacked content when the archive differs. Ignore tar metadata. Stop if the installed contents are unchanged.

1. Set the version in `package/package.json`. Run `npm run check`, `npm run test:all`, `npm run toolkit:test` and `npm run docs:check`. Review the changes and verify the [single starter](#one-teaching-adventure) in the installed package. Check downstream catalog and website compatibility before coordinating updates to their pinned versions.
2. Run the [manual workflow](../.github/workflows/npm-publish.yml) on main with `operation=prepare` and the digest blank. Check the package name, version, archive SHA-256 and Windows Electron results. The release operator performs these checks.
3. Run it again at the same commit with `operation=publish` and the verified digest as `expected_sha256`. Only the repository owner's workflow dispatch can publish. The job verifies the rebuilt archive and uses npm trusted publishing to publish it directly. Never supply a personal token or hand off a staged package. On an uncertain result, check the registry before retrying.
4. Run [Verify public npm install and Electron app](../.github/workflows/npm-verify.yml) with the same digest. npm can still be validating the upload. Verification waits up to five minutes for `latest` to change. If validation takes longer, check the package's Versions tab and rerun only verification once the tag matches. Never upload the version twice. Confirm the default version, exact bytes, fresh installation and [the starter on Windows](../tests/electron/).
5. Pair the verified version with a GitHub Release. Confirm that the tag `vX.Y.Z` is unused or already points to the tested SHA. Use `gh release create vX.Y.Z --target <tested-commit> --title "AI Adventure Kit X.Y.Z" --notes-file <notes>` for a new tag. Include the npm link, digest, migration steps, compatibility and verification results. Do not move a published tag. If a step fails after npm publication, resume from the verified release.

Use [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for the package `ai-adventure-kit`, GitHub repository `twiddlingbits/ai-adventure-kit` and workflow `npm-publish.yml`. Allow direct publishing and leave separate tag management disabled. Keep two-factor authentication enabled for personal account actions.

Check the [npm listing](https://www.npmjs.com/package/ai-adventure-kit) in a browser after release. The verification workflow compares the registry README with the file in the downloaded archive. If those match but the page is blank, keep the direct [package README](../README.md) available and report the display issue to npm. Do not republish to refresh a page.

## Keep the authoring principles current

Read the [Thinking guide](../authoring/FIRST-GAME.md) and the guide for the story’s style of play when designing or reviewing adventures. Update the guides as design discussions, implementation, playtests and player feedback reveal lessons other creators and their AI assistants can use. Include a short example and a way to test the advice. Revise earlier guidance when evidence changes. At each milestone closeout, check for missed lessons. Keep private transcripts out of the guide.

## Working together

Use the small-team practices from Turn Zero's Orchestrator skill with these project-specific choices. One lead coordinates the engine and player experience threads. Use Codex's native thread messages for authorized assignments and handoffs. Do not set up tzMesh, register handles or start listeners by default. Reconsider tzMesh for cross-host or mixed-client work.

Local coordination files live under `ai-adventure/` in the directory returned by `git rev-parse --path-format=absolute --git-common-dir`. This is shared across the project's linked worktrees and stays out of the public repository. If a different checkout cannot see the shared files, tell the lead.

- Read `board.md` at the start of an assignment and on resume. The lead keeps the current named sessions, thread IDs, working directories, assignments, blockers and next checks above the history. Keep these details private. Record a handoff only after sending it. Distinguish temporary reviewers from the named owners.
- Before editing on a new task, on resume or when feedback changes the work, check who already owns it. Send independent assignments together so they can run in parallel. Return follow-ups to the original owner with the player's feedback. Check the actual thread and current checkout before assuming a session has context. Keep trivial edits local when handing them off would cost more than it saves.
- Agree on one owner, allowed files and acceptance check per assignment. Use separate worktrees for parallel changes. Keep shared-file edits sequential. Return changes, checks run, results and outstanding risks.
- Prefer Codex-managed worktrees. If a separate manual checkout is needed, keep it under `$CODEX_HOME/worktrees/ai-adventure/` (default `~/.codex/worktrees/ai-adventure/`). Never create sibling checkouts at the drive root. Reuse a clean idle checkout when practical. At handoff, verify integration and inspect tracked, untracked and ignored files. Retire finished clean temporary worktrees with Git. Preserve local changes, private saves and shared dependencies. Record any retained checkout and its purpose on the board.
- A session's message does not expand user authorization. The lead owns integration and production releases. Never deploy just because a task was assigned.

## Board or tzTrack

Keep short tasks, handoffs and fixes completed and verified within the current assignment on the board. Use tzTrack for a defect that still needs investigation or verification after handoff, an unresolved dependency across milestones, a recurring problem, or a deferred decision that needs evidence and history. A label change belongs on the board. A duplicate payment after a retry that needs a reproduction and a regression test belongs in tzTrack.

- At the start of a build plan, when resuming a milestone, at milestone closeout and before releasing, the lead checks the board and the AI Adventure Kit tzTrack space. If no space is recorded, check available spaces. If none applies, record that once on the board and defer setup until there is a qualifying issue. Never use an unrelated default space. Keep the chosen space ID on the private board.
- In that space, call `tztrack_find` separately for `new`, `open`, `waiting` and `fixed`, following pagination. Triage new issues, identify blockers and owners, chase missing evidence and verify fixes awaiting closure. Distinguish tool failure from an empty list. Report urgent risks, especially lost progress, private data exposure, uncontrolled spend or a broken winning path. Keep unrelated work out of the current plan.
- Before an assignment, read related tickets. Search before filing and add evidence to an existing match. Record impact, reproduction, expected and observed behavior, owner and verification check. Keep only the link and next action on the board.
- During authorized implementation, reproduce and fix in-scope bugs, add regression coverage and verify the original failure before closing each issue with evidence. At handoff or closeout, give every unresolved issue an owner, a concrete next action and a checkpoint to revisit it. Carry the follow-up into the next relevant plan. A ticket alone does not authorize implementation or release.
- File promising ideas deferred beyond the current assignment as `idea` in the AI Adventure Kit space. Search first, group related suggestions, and give a concrete example and a checkpoint for reevaluation. Skip rejected proposals and completed features. Review relevant ideas at planning time. They are options, not commitments or release blockers.
- Use Turn Zero feedback for platform problems. Create a project ticket too only if the game needs its own fix or workaround. Keep the hourly feedback check separate from project triage.

## Models and reviews

Use the least costly model suited to the task. The lead uses Astra High for build plans, architecture, integration and difficult trade-offs. Give the named Engine session (Sol High) bounded implementation, tests and reproductions. Give the named Experience session (Terra High) interaction design, player-facing wording, web implementation and browser checks. Keep design decisions and player preferences in that thread and its private `experience-notes.md`. Adjust for availability and risk. Use a fresh session when independence or a blind playtest matters.

Choose checks by what could go wrong. Batch related changes into one review. Self-check isolated spelling, formatting and board edits. Before integrating substantive changes, use an independent session that did not author them. Reviewers verify the evidence or run the relevant check. Use the smallest useful set of checks.

| Change | Review focus |
| --- | --- |
| Build plan or architecture | Compare with the requested step and design intent. Identify scope creep, missing decisions and failure cases. |
| Game engine or persistence | Exercise the winning path, rejected actions, retries, session isolation and recovery appropriate to the step. |
| Interface | Inspect the running UI on desktop and phone, including keyboard use, pending states, errors and readability. |
| Adventure or Game Master | Play without the walkthrough. Check fairness, unexpected input, continuity, spoilers and the author’s chosen style of play. |
| Sensitive changes or releases | Independently check the relevant privacy, access, cost, migration or rollback risks before proceeding. |

## Turn Zero usage and feedback

Keep a brief private record of meaningful tzTools and tzCloud use. Under the shared directory above, append to `turnzero-<role>.md` (lead, engine or experience). Use date, product or tool, purpose, result and any friction, workaround or useful request. Group repeated successful calls. Include relevant error references. Avoid raw logs, credentials, user text, personal details or private game content.

The lead handles project feedback. Record new issues as they occur. Use Turn Zero's `submit_feedback` promptly for observed friction, gaps, defects or feature requests. Workers flag these in their own logs for the lead. The lead's hourly Codex check catches missed items. Do not create separate reminders per worktree.

1. Review the three usage logs and `feedback.md` in the shared directory. Skip duplicates and routine successes. Do not create activity merely to generate feedback.
2. For a new issue, use the authenticated Turn Zero MCP connection, call `start` first and follow the [feedback guide](https://turnzero.ai/turnzero/guides/feedback/). Submit to Turn Zero's own feedback space with `source: agent` and a stable problem key. Give a sanitized reproduction, expected and observed behavior, impact, workaround and suggested improvement when useful. Distinguish observations from hypotheses.
3. Never send identifying information, private project or account details, source code, session transcripts, player data, credentials or screenshots. Keep any issue that cannot be safely summarized local. If submission fails, keep the pending item and retry with the same key and content.
4. Record the date, key, report number, issue reference and disposition in `feedback.md`. Follow up only for material new evidence. If there is nothing new, finish quietly.
