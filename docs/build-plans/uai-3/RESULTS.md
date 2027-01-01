# Kit phase 3 · Local verification

## Findings and decisions

| Finding | Verified result |
| --- | --- |
| Different IDs for the two editions of The Hollow That Answers | Both staged games report `the-hollow-that-answers`. The same title can be grouped while saves stay separate. A restore from the other edition fails in both directions and leaves the active checkpoint unchanged. |
| Ambiguous host guidance | [Host integration](../../../package/APPS.md) and Classic Adventure Kit's hosting guide distinguish the native APIs from the shared UAI session. Both point to `universal-adventure-interface/examples/terminal/README.md`. |
| Inconsistent filenames and catalog assumptions | The staged entries are `module.aak.md` and `adventure.cak.json`. Trusted Classic authors can also use `game.cak.ts`. Only the data entries ship in this publisher archive. Both kits, the catalog validator and the isolated site resolver agree on the four listings. |

A selector locates a listing. The listing identifies the game and edition. The engine checks the source, and the host decides which code and services run. Neither the directory name nor a public title establishes save identity. Content dates describe changes to the games. The publisher records the source history in `docs/maintaining.md`.

## Checks

- AI Adventure Kit passed `npm run check`, 332 standalone tests with one catalog skip, all 382 tests with `AI_ADVENTURE_CATALOG` set to the reviewed Lantern Games checkout, 11 UAI tests, `npm run docs:check` and the installed `npm run toolkit:test`. The Bell, Night Post and Ferry source files moved without changing their text.
- Classic Adventure Kit passed its native, browser, installed package, UAI and catalog checks. The reviewed launcher could bind a trusted compiled TypeScript game. Automatic discovery selected JSON only.
- The reference loader opened all four games by package selector, listing, explicit engine and suffix. It rejected mismatched IDs and dates before a model call. The Classic walkthrough took 49 steps and verified the 15 and 10 point endings. Three Thinking games reopened their selected media after a fresh restore and rejected earlier media references.
- Six scripted responses exercised Thinking startup and a move in each game. No paid model ran. Game Master feedback on issues, entertainment and optional challenges was off. These checks establish media delivery. Playback quality and live Game Master decisions remain outside this check.
- The coordinator verified all four routes under three game IDs, 73 isolated website tests and both kinds of cards at 360, 768 and 1440 pixels in Chrome. Browsing required no engine import or model call. All 192 launch files matched the source, totaling 48,165,519 bytes.
- A clean clone reproduced the publisher archive after normalizing the root license line endings. Only that file differed from the earlier dated preview. The fresh consumer and site resolver checks passed again on the reproducible archive.

## Reproduce locally

Follow the [local reference setup](../uai-1/RESULTS.md#try-the-offline-rehearsal). Run `node tests/uai/ferry.mjs ansi` here or `node tests/uai/orchard.ts ansi typescript` in the matching Classic checkout. Use `plain` for a text terminal. The Ferry prints its offline rehearsal commands. The Classic launcher also accepts `json`.

For the four installed games follow `lantern-games/docs/maintaining.md` and use its `scripts/check-installed.mjs`. Local archive SHA-256 values identify the actual builds used.

| Candidate | SHA-256 |
| --- | --- |
| AI Adventure Kit | `6aeb956144a0ab74ca054c51010802a513d776bac9094c749b6e73592f5acf21` |
| Classic Adventure Kit | `dc71ed5a24009ddd9bb140aea53962e061ff6bcc02e0666bae6da192a028e752` |
| Universal Adventure Interface | `6bbadda3d14dc9010069ec5e42f0b91f34b10603eddcc68dcc69d9510ec0cf56` |
| Lantern Games | `6475ecbaaa5591a47ecb17bfb0c59dd6938d1cf19e19c658276aa2cd4539ebd6` |

## Before a hosted switch

- Follow the hosted save check in the reference rollout. Start fresh in each UAI edition. Verify on disposable data that a pre-UAI `hollow` save is neither offered to a player nor imported into either edition.
- Use one reviewed, immutable publisher revision for both kit release workflows. Update checkout locations and paths together. Replace the example's plain path in both guides once the authoritative public link exists.
- Keep executable TypeScript behind an explicit trusted launcher. Any new generic execution path needs separate review.
- Recheck the host's session, service and media lifecycle before switching the public catalog. All results above are local.
