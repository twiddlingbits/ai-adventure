# 3E.26 · World rules after each resolved step

The owner approved the [revised lifecycle](../../architecture/execution-lifecycle.md) after reviewing the two Cave editions. Replace the dedicated patrol and contact language with reusable rules. Stay in Classic. The bridge troll keeps his existing puzzle.

1. Give world rules read-only facts about the current action, positions and travel destination. Check ordinary travel blockers before travel. Run ordered stages once at the settled location. Each stage uses a single snapshot. Reuse existing transfers, conditions, random assignments, messages and endings.
2. Express a fixed route with an integer index and a wandering route with eligible neighbors. Test both outside Cave. Keep movement private, remember the previous room, validate all references and preserve the deterministic draw order and group rejection behavior.
3. Migrate both Cave games. Test staggered starts, pursuit, escape, knife throws, theft, saves and undo. Compare the two editions to the supplied reference results and the 3E.25 baseline. Check the other Classic games, author documentation, TypeScript, full offline suite and preview.
4. Independently review before integration. Report the vocabulary added and removed, the cost to authors and any remaining differences.
