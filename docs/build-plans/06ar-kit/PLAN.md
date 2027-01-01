# 06AR · Release AI Adventure Kit

Make the Thinking toolkit easy to distinguish from Classic Adventure Kit. Publish it as `ai-adventure-kit` with a single command, `aak`. Rename the shared catalog to `universal-adventure-catalog`. Keep Git history and use the new names throughout current instructions, workflows and package consumers.

## Boundaries

Keep the public game format, Thinking gameplay, identifiers, guest storage and private draft directories stable. Leave historical milestones and third-party projects alone. A fresh install must work without the previous package, a global command or a sibling checkout.

## Sequence

1. Check the repository identities, package name and command. Review ongoing work and keep unreleased drafts separate.
2. Change package metadata, imports, CLI instructions, generated prompts, build scripts and release verification together. Review references to the old name individually, including names that identify private data.
3. Run the full toolkit suite, catalog checks, documentation build, isolated installation and desktop checks. Test the new archive with both downstream consumers before release. Review the packed contents against the previous version and check that no private files ship.
4. Verify the public install, README, exact archive, examples and GitHub release tag. Update the catalog and website to use the verified versions. Exercise Thinking saves and media, the new Classic player in both formats, and fresh visits with an old Classic cookie. The replacement Classic player starts fresh.
5. Verify the published guides, CLI instructions, links and website in production. Only then consider removal of the old package, subject to registry policy. Record any outstanding work without changing a released version.

## Release checks

Restore a disposable Thinking session from 0.5.6 and verify revision, media, retry and undo. Use clean dependency locks, exercise both Classic editions with concurrent visits and check that old Classic cookies open a fresh title. Confirm the previous deployment can be restored without fetching retired dependencies.
