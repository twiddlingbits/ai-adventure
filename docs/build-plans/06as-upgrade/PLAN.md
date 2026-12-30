# 06AS · Upgrade guidance and trusted publishing

Help authors moving from `ai-adventure` choose the right kit and command. Remove first-release staging and validate routine publication from GitHub Actions. Preserve the game formats, saves and existing runtime.

1. Check the migration notes against the installed commands. Test package verification with Windows and Unix line endings while keeping the published archive digest check exact.
2. Review the workflow permissions, release guards and archive contents. Compare the unpacked files to 0.6.0. Run the full catalog, package, documentation and desktop checks before release.
3. Publish the tested archive through the configured npm trusted publisher. Verify the public default, README, installation and Windows app. Create the matching GitHub release and verify the tag.
4. Update the catalog and Take a Lantern to the verified package. Keep Classic and game sources pinned. Regenerate both sets of guides. Check the site archive, production settings and rollback path. Verify live games, audio, links and service health after the change.
