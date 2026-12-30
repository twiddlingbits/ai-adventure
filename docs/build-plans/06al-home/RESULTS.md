# Home opens the catalog

[AI Adventure 0.5.4](https://github.com/twiddlingbits/ai-adventure/releases/tag/v0.5.4) shipped at `d9b957b`. The [package README](https://github.com/twiddlingbits/ai-adventure-kit/blob/d9b957b6c366294ce38302447367ee918c3a425d/toolkit/README.md) introduces Classic, Thinking and optional media. The starter section points to the files to edit and the detailed guides.

## Why a finished game could open at home

A saved journey survived across tabs, but the request to stay on the catalog lived only in the current tab. In a new tab the picker treated any saved game as a request to resume, including after victory.

On hosts with public story links, a fresh home visit now starts in the catalog. The player can still refresh game data during play, follow a direct story link or select a saved adventure. Standalone previews retain their tab preference. No save or story migration is needed.

## Verification

- Reproduced the old behavior with disposable sessions and scripted replies. In Chrome the new picker showed the catalog on a first visit, during play and after both victory and defeat. Checked the home icon, referral parameters, direct links, keyboard focus and Resume. At 390, 800 and 1280 pixels the catalog showed one, two and three columns with and without JavaScript.
- Independent review covered pending requests, recovery, standalone play and direct links. Both full test runs passed 1,169 tests. One local assistant process timed out on an earlier run. A separate GitHub check once returned the previous request ID. The focused checks and rerun passed. The intermittent local assistant behavior is tracked separately.
- Type checks, documentation, installed starters, nine catalog checks and 24 Classic cases passed. The [public install check](https://github.com/twiddlingbits/ai-adventure/actions/runs/52316082034) matched the registry README and archive and exercised both Windows Electron starters. Chrome displayed the README on the default and versioned npm pages.
- The live homepage showed all six cards and a saved journey's Resume action. A disposable live session verified a game opening, a move, narration, background audio, video delivery and identical narration replays. These were navigation and delivery checks. GM feedback on issues, entertainment and difficulty was off.
