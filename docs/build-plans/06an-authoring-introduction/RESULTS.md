# One source for the authoring introduction

[AI Adventure 0.5.5](https://github.com/twiddlingbits/ai-adventure/releases/tag/v0.5.5) shipped from `31ca05c`. The [authoring guide](../../../authoring/README.md) now supplies the introduction, credits, setup instructions and two starter cards on [Write your own adventure](https://www.takealantern.com/authoring/index.html). The website controls the layout and inserts the installed package version into each starter command.

## What changed in the package

Compared with 0.5.4, five files changed in the published archive. They are the package README, agent instructions, authoring introduction, project description and package metadata. The package includes the [shared description](../../project-description.md) and 20 distinct search keywords. Game code, stories and save formats are unchanged.

## Verification

- All 1,169 tests passed, as did type checks, documentation validation and both installed starters. The catalog passed nine checks and 24 Classic cases.
- The [public install check](https://github.com/twiddlingbits/ai-adventure/actions/runs/52357909378) verified the registry README, both starters on Windows and the archive SHA-256 `02e26b50663f85d7d937c59f5dc6688ecd599cfa80294e3c18bb975a704b7c22`. Chrome showed the README on the default and versioned npm pages.
- The website passed 56 tests with the published package. Changing each of the 12 source fields changed its corresponding output. Missing required content stopped the build with a message identifying the guide. Both prompts used 0.5.5. The cards stacked on phones and appeared side by side at tablet and desktop widths.
- All 83 public files matched the deployed archive. Both links on the [live guide](https://www.takealantern.com/authoring/index.html) opened the corresponding starter. Both engines listed their three published adventures.
- A disposable session verified the Dragon opening, guest resume, a move, music, video delivery and identical opening replays. The browser check used a read-only copy of the recorded opening and verified that the highlight advanced and cleared on Stop. The site’s daily speech allowance limited the new reading, so fresh synthesis and replay of that reply remain unverified for this release. GM feedback on issues, entertainment and difficulty was off for these technical checks.

## Maintenance

Edit the introduction in the toolkit. If its Markdown structure changes, check both the rendered guide and the website build before release. Keep each engine’s linked heading and summary together so the starter cards can use them directly.
