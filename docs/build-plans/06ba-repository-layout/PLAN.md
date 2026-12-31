# 06BA · Organize the single-engine repository

Make the module reader, session contract, AI Game Master, server, players and author tools easy to find. Keep the public engine and helper imports, game identity, saved data and page URLs stable. Give the two web player exports names that explain their purpose. The individual-game launcher is separate work.

1. Move the source and feature tests by responsibility. Preserve the prompts, rules, example content, identifiers, migrations and shared terminal sources.
2. Separate package assembly from the CLI. Make the published manifest the single source of the release version. Keep an explicit list of distributable files.
3. Update development tools, workflows and current guides. Check both the native browser server and the installed player. Verify the author starter against the tutorial.
4. Check the standalone and catalog suites, public types and package, then build the dependent site with both its pinned and local dependencies. Update references in the catalog. Review before integration.
