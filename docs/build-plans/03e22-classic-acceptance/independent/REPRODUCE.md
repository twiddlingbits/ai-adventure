# Reproduce the independent author review

Use Node 24 in a clean archive of `1dbf3554e806d8044e3650571dbda2b13892b428`. Copy this independent review directory as `evidence/` directly under the export, beside `engine/` and `scripts/`. The commands use offline transports and do not need project dependencies.

```powershell
foreach ($variant in 'first-working','revised') {
  Get-ChildItem "evidence/$variant/*.case.json" | ForEach-Object {
    node scripts/try-adventure.mjs "evidence/$variant/adventure.json" --case $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Unexpected case failure" }
  }
}
node scripts/try-adventure.mjs evidence/revised/adventure.json --case evidence/first-working/reed.case.json
node scripts/try-adventure.mjs evidence/revised/adventure.json --references chamber.open
node scripts/try-adventure.mjs evidence/revised/adventure.json --references reed
node evidence/probes/runtime.mjs
node --test engine/tests/movement.test.ts engine/tests/condition-shapes.test.ts engine/tests/gm-fields.test.ts tests/gemini.test.mjs
```

Each of the first eight runs exits 0. The old reed case against the revised adventure exits 1 at entry 10. Both reference searches and the runtime probe exit 0. At this commit the targeted regression selection reports 26 passing tests. The runtime probe prints actual adapter envelope summaries and engine rulings. Its two relocation branches deliberately print divergent results so that the exact discrepancy is visible. The captured records are synthetic authoring evidence.
