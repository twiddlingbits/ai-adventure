# 06AQ · Thinking-only toolkit

Implementation through `30bd36c`. The [pre-cut revision](https://github.com/twiddlingbits/ai-adventure/tree/7eaa52e5372e33613696ccd285e3e65050993d96) retains the old engine, execution specification, examples, historical plans and original tests. No Git history was rewritten. Thinking's fixed-solution author guide still uses the word “classic” to describe the style of play.

The CLI creates a Thinking module by default. The existing Thinking flag is accepted. JSON stories and mixed folders are rejected. The server, player, exports, guides, tests and install checks now target Thinking. The browser and desktop save identities and storage migrations are unchanged.

Independent review caught an invalid local media policy. The corrected policy permits Blob audio for speech or recorded media. The reviewer checked local and embedded players with text, speech and recorded media. Regression checks cover the policy, a persisted turn and retry, malformed folders and removal of legacy endpoints and package exports.

The documentation check, both type checks, local tests and full catalog run passed. The final full run passed 345 tests without skips. The packed installation passed authoring, build, assistant play and preview startup. These were offline game checks with fixed replies. No live GM feedback was requested or collected. No model or speech spend. The Windows Electron workflow remains a release check.

The public npm package, live website and catalog have not moved. Before a release, migrate downstream Classic validation, gameplay, menu and author guide generation separately. Leave existing deployments pinned until the replacements are ready.
