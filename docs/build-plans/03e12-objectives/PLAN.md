# 3E.12 · Generalize objectives

[Requirements](../../../GAME_REQUIREMENTS.md#3e12-objectives) · [Decision 027](../../decisions/027-objectives.md). Independent plan review before coding. Format 15 replaces format 14. No compatibility parser, upload, paid play or deployment.

## 1. Authoring contract

Replace the objectives object and root quest with one list of 1–9 entries. Give each a unique id and nonempty text. Exactly one main entry omits optional. Its optional when list provides the first matching conditional text, otherwise use text. On victory use won if present, otherwise a neutral victory heading. Other entries specify optional:true. Only optional entries can have visibleIf (true right now) or revealIf (once true, remembered), never both. Omitting both shows the goal from the start. Require completedIf on optional entries. Evaluate it against current facts. Reject unsupported fields, bad conditions, private action inputs, duplicate IDs and invalid lists with paths. Use shared ID and text bounds, with optional text capped at 200 characters. The reviewer found eight 500-character entries could exceed the opening prompt budget. Test the shorter bound together.

```json
"objectives": [
  {"id":"stone","text":"Bring the sunstone back to the survey hut","won":"Sunstone recovered"},
  {"id":"cricket","optional":true,"text":"Bring the silver cricket back to the survey hut.",
   "revealIf":{"at":"pool"},"completedIf":[{"at":"hut"},{"carrying":"cricket"}]}
]
```

Migrate every built-in adventure and the starter, preserving directions and victory headings. The cave keeps its existing endings for 10 or 15 points. No objective-specific restrictions on implicit pickups.

## 2. Lifecycle and presentation

Remember revealedObjectives as IDs in state, evaluated initially and after each settled action including changes from automatic rules, before the next model call. A compound visit counts even if the player leaves in the same order. Keep state copies isolated through save, reload, undo, replay, failed requests and restart. Never store a completion flag. Do not reveal anything merely by testing completion.

Keep scene.objective as the primary string. Add optionalObjectives?: {text:string, completed:boolean}[] in authored order, omitted if empty, to both public and model views. Exclude hidden entries and rule metadata. Label optional and complete in words on desktop and mobile, keep the main direction and victory heading. Show visible entries in GOALS and JOURNAL. Give a short transcript notice on first lasting reveal. Remove focus commands and update help. No changes to turn costs, tool vocabulary or winning rules. Check model request size.

## Review decisions

The independent review caught a possible spoiler. Empty condition lists pass an all-of check. Reject them on each objective test and require a nonempty if for every when branch. The premise intentionally advertises a bonus. Test hidden content with unrelated wording. Create a fresh list when latching a discovery, including after costly refusals or observations. Compare the IDs at the start and end of a turn for one noninterrupting notice per new goal, including shortcuts and partial orders. Keep object focus separate.

## 3. Proof and handoff

- Cover zero, multiple, initially known, location-only, reversible and hidden goals, a non-item goal and malformed drafts. Check compound discovery, no repeat notice, undo, reload, retry and both scores. Test privacy in scene and provider input.
- Update change-impact references, fixtures, templates, author reference, principles and worked examples. Compare all offline supply, discovery and order cases and three cave paths with the baseline. Replay all checked-in cases with both adapters. Run check, docs build and the full test suite. Inspect the optional panel with multiple entries.
- Independently review the integrated changes and preserve results. Leave player properties, movement hooks, encounter changes and Adaptive focus for separate decisions.
