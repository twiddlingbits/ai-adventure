# 3E.29 · Select portable items across rooms

1. Extend Classic automatic transfers. Let `moveObjects` choose either an explicit `objectIds` list or the complete list of portable items with `all: true`. Accept named rooms in the source array. Let both automatic forms use `{"system":"anyRoom"}` for items lying loose anywhere.
2. Keep the existing [timing and group checks](../../architecture/execution-lifecycle.md). Validate competing writes, invalid sources, exclusions and destinations before play. Test containers, direct inventory, missing items, empty groups, properties and Undo.
3. Simplify the 350-point Cave's dragon rooms and egg recall. Preserve the separate rules for held and absent eggs. Compare all recorded turns before and after the rewrite and replay the Fortran comparisons. Update the Classic guide and examples.
4. Check types, run all built-in replays and repository tests, rebuild the adventure and authoring pages, review independently and record results. Keep saves and production untouched.
