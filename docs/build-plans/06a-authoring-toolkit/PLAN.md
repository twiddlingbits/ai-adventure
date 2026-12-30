# 06A · Independent authors, a shared catalog and a website

1. Separate the two engines, their Game Masters, readers, tests, browser player and authoring guides from site packaging. Keep the [execution lifecycle](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e5372e33613696ccd285e3e65050993d96/docs/architecture/execution-lifecycle.md) and provider defaults intact.
2. Pack an installable Node 24 CLI. From a clean folder create, validate, test, build and preview both formats. Let an existing coding assistant run the Game Master loop without a provider key. Offer an explicit paid mode using the author's local `.env`. Check the package contents and verify both modes without sending real player data.
3. After these checks pass, build Take a Lantern against a fixed version of the package. Confirm equivalent client behavior and private server files.
4. Give the six published games one catalog repository, including their tests. Pin the catalog used in engine regression tests. Review proposed additions as data with an explicit catalog selection.
5. Give the website its own repository. Keep the author package usable without a website checkout, tools for operating a site, guest database or publishing credentials.
6. Validate catalog pull requests. Build a release from an approved revision, test before promotion and support rollback. Keep draft material, keys and executable submissions out. Verify that games in progress cannot silently change rules.

Review each boundary independently. Record releases, any manual setup and evidence in the results. Do not remove access to earlier revisions.
