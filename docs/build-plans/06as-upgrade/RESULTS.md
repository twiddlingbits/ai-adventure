# 06AS · Upgrade guidance and trusted publishing

[AI Adventure Kit 0.6.1](https://github.com/twiddlingbits/ai-adventure-kit/releases/tag/v0.6.1) shipped from `f8eb9a5`. The [upgrade guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/toolkit/UPGRADING.md) explains the new package name, the `aak` command and where to find Classic Adventure Kit.

GitHub Actions [published through npm trusted publishing](https://github.com/twiddlingbits/ai-adventure-kit/actions/runs/52785949778). npm confirmed the publisher was valid. The initial staging procedure was removed. Comparing the public archive with 0.6.0 found changes only in the README, the upgrade guide and package metadata. The engine and save format stayed the same.

All 345 tests and the installed toolkit checks passed. The [public verification](https://github.com/twiddlingbits/ai-adventure-kit/actions/runs/52786412466) checked the registry README, installed the sample, verified its commands and exercised the Windows desktop player. Documentation comparisons now tolerate platform line endings. The archive checksum still has to match exactly.

The catalog and website candidate passed with 0.6.1. The owner requested a shared README before the website went live, so the [combined deployment](../06at-readme/RESULTS.md) used 0.6.2.
