# 015 · Revise a puzzle with one authoring format

Accepted for Step 3E.3. [018](018-single-condition.md) supersedes the requirement to wrap a single test in a list. [016](016-named-properties.md) replaces the version and names the visibility condition on routes. Extends [005](005-adventure-boundary.md) and [013](013-author-testing.md). Replaces the format version in [012](012-route-conditions.md). Visibility, passage, current possession and the public model interface remain unchanged.

## Context

Adding mourning crepe to the bee ritual required three rule edits, a new inscription, two hints, a goal change, two scene edits and a version change. A mechanical edit can pass validation while making a clue misleading. Counting repeated strings cannot distinguish an intentional storytelling choice from conflicting rules.

## Decision

Make a single prerelease change to format 4. Reject previous versions at the boundary. Keep the engine's types, validation and execution aligned. Use a list for every `if`, including single requirements. Test every member and retain the first failed requirement's own refusal. A specific placement reads `{"item":"swarm","inside":"hive"}`. A transfer reference still tests present possession. The [plan](../build-plans/03e3-authoring/PLAN.md) defines the remaining names and defaults.

Keep structural analysis in the local author tools. Identify referenced IDs by their role and scope. Show related prose separately so an assistant can judge meaning and propose changes. Keep reports, puzzle solutions and recorded replies out of player views and model prompts. Do not infer game behavior from words in the report.

Compare three approaches before making the runtime larger. An authoring assistant can write a persistent scene detail once. The playing model can narrate the current public facts in its own words. A new mechanic earns its place only when it improves revision and correctness on unrelated puzzles. Evaluate shortcuts and failure recovery as well as live responses. A missing player-visible consequence must not depend on the model remembering a past turn.

### Result of the placement trial

Adopt one optional link within format 4. A location detail can name a fixed local object in `about`. A lit examination includes the same matching detail. This keeps a visible change in one place even when the object has independent status, such as occupancy. The line remains public in the scene. The author still decides what can be seen and the engine never derives visibility from ownership. Two unrelated trials found that the live narrator could omit a fact supplied only in the scene when explicitly examining the object. [Results](../build-plans/03e3-authoring/RESULTS.md) compare the alternatives.

## Consequences and verification

Existing drafts need revision. The format number invalidates older run definitions, including bookmarks, when an updated game is started. Keep old review fixtures as historical input to tests only. Replay the same operations on both sides of the cutover. Compare rulings, public briefings, journal entries, hints and state. Reject malformed conditions and obsolete names with paths. Test a real rule change, an outdated clue, an ambiguous ID and a reference with no prose match. Keep review output outside the deployed application.
