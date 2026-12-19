# 3E authoring comparison

Paper design review against format 2 and the current guide at f791be4. The excerpts below are partial sketches, not validated adventure files. Proposed syntax is illustrative, not an agreed schema. No draft was executed, no live model was called, and no elapsed time or model cost was measured. Counts are estimates of author decisions or structural edits in these sketches, not measurements of author effort. Common descriptions, messages, aliases, validation and full story data are omitted from every option.

## Candidates and counting

- **F2** is the current format and guide. **Guide** uses the same engine and rules with a clearer assistant explanation. It cannot change capability.
- **Narrow** means one-level starting placement, explicit visibility and access, declared independent state only where needed, and checked multi-change actions. These are assumptions for comparison, not promises about the eventual design.
- **General** means arbitrary declared properties and composable effects with conditions. It also needs validation, conflict and order semantics. The sketches deliberately do not imply those already exist.
- Independent facts count logical facts whose values can vary separately, excluding static story prose. Repeated conditions count extra places where the same rule must be restated in the sketch. Dummy objects count objects invented only to simulate state. Revision edits count semantic locations changed, not lines or wording. Alternative designs could change these counts.

## Customs shed

**Brief and first draft.** A closed opaque chest contains a ruby. Open it, take the ruby and carry it west. An empty-handed crossing leaves a return route. The chest's contents are unknown until opened. Author-facing explanation: “The lid starts shut. Nothing inside can be seen or taken until it opens.” Facts: lid position and ruby location, two. A route and victory check depend on carrying the ruby.

- F2/Guide sketch: `ruby.room = shed; ruby.take = [requires chest switched]`; `chest.switch = false`; open switches it on. This prevents early pickup but the ruby's room placement and normal projection reveal it before opening. A named `remove` needs a matching `store` and does not establish hidden starting contents. **Unsupported** without inventing misleading scenery or special handling. Repeated condition at least one, dummy objects zero. Clearer prose cannot enforce secrecy.
- Narrow sketch: `chest { open:false, opaque:true, contentsVisibleWhen:open, contentsReachableWhen:open }; ruby { inside:chest }`. The ordinary take action moves the revealed item. One placement, no duplicate object list. Repeated conditions zero, dummy objects zero.
- General sketch: `ruby.location=inside(chest); chest.properties={open:false, transparent:false}; visible = open || transparent; reachable = open`. This can express the same rule, but needs property typing and shared visibility/access semantics. Repeated conditions zero only if these predicates are reusable, dummy objects zero.

**Revision.** Add a second separately identifiable jewel, then make the lid transparent. F2/Guide require a new object and a visibility redesign which remains unsupported. Narrow adds the second object's placement and changes the chest visibility policy, two semantic edits, assuming transparency is an explicit supported policy. General adds one object and changes transparency, two edits. The design must choose between similarly named jewels, expose neither through early IDs or errors when opaque, show both through glass without permitting pickup, and preserve knowledge without granting reach after closing. Compare full public projections of an empty and occupied opaque chest. Undo the combined open-and-take as one order. A generic `visible` formula is not sufficient unless the engine also prevents hidden target leakage.

## Flashlight

**Brief and first draft.** Remove the battery while switched on. Light goes out. Reinsert it and the beam returns because the switch remained on. Facts: battery location and switch, two. The beam is derived, not stored separately. Author-facing explanation: “The light works when the battery is fitted and the switch is on.”

- F2/Guide sketch from `engine/tests/lighting.ts`: `light:[{inside:battery,container:flashlight},{switched:flashlight}]`, a checked `store` and `remove`, plus on/off switch actions. Supported. The placement condition is repeated in the light rule and the switch-on prerequisite, one extra occurrence. No dummy object.
- Narrow sketch uses the same two facts and derived light with the existing checks. No new mechanism is required for the first draft. Repetition and dummy count match F2.
- General sketch: `light = battery.inside(flashlight) && flashlight.on`, with `remove(battery)` and `store(battery,flashlight)`. Reusable predicates could remove a repeated expression, but a property system is unnecessary to represent the behavior. Zero dummy objects.

**Revision.** Require switching off before removal. F2/Guide add one `requires` entry on the remove interaction, one semantic edit. Narrow and General also add one guard. This is a tie on authoring changes. Test removal on and off, insertion after removal, beam state, descriptions and undo. A guide that shows this existing pattern is cheaper than adding a new state mechanism.

## Flooded observatory

**Brief and first draft.** Fit a cell, switch on a radio, send a warning. Let removal while on leave the switch on. Reinserting the cell restores power. Facts: cell location, switch and warning sent, three. Derive power from placement and switch. Author-facing explanation: “The switch stays where you left it, even without the cell.”

- F2/Guide sketch: `inside(cell,radio)` and `switched(radio)` guard the `send warning` action. `store` and `remove` move the cell, and the radio's switch is independent. If sending ends the game, use a finish effect. If the warning must persist without ending, use an authored switch on an appropriate object. Do not claim arbitrary event history exists. Two prerequisites on send, zero dummy objects if the radio's switch can represent the one required persistent state and sending ends the story. If both radio power and sent status must remain independently queryable, a separate state carrier is needed in format 2, one dummy object. Guard expressions also recur in player-facing state descriptions where needed.
- Narrow sketch: `radio.on`, cell placement, and a declared `warningSent` flag changed by sending. Guard send with both power facts. No dummy object. General sketch uses the same facts as typed properties and checked effects, also no dummy object. Both require a precise rule for which facts are private or visible.

**Revision.** Removing the cell while on also turns the radio off. F2/Guide `remove` changes location only, and a separate switch action cannot make both changes atomic in one player action. **Unsupported** as a faithful single action. A narration-only “switch clicks off” would contradict state. Narrow and General each add one off effect to removal, one semantic edit if atomic multi-change is supported. Test removal when on and off, reinsertion staying off, failed removal changing neither fact, and one undo restoring both. A general effect list additionally needs explicit ordering, validation and rollback rules. This example supports a small checked multi-change operation, but does not alone justify arbitrary properties.

## Museum plaque

**Brief and first draft.** Accept river and stream, privately. The right answer opens a gate. Facts: gate open, one. Author-facing explanation: “Either listed answer opens the gate.”

- F2/Guide sketch: `effect:{type:switch,value:true,answer:{mode:concept,accepted:[river,stream],wrong:...,unclear:...},success:...}`. One answer list, no repeated condition or dummy object. The guide must call these accepted answers because matching is enumerated, not unrestricted semantic judgment.
- Narrow and General can retain the same checked answer rule. A generalized property system adds no value for this draft.

**Revisions.** Add brook, one list edit in all candidates. Then replace the gate opening with revelation of a clue. Format 2 binds `answer` to `switch`, while `discover` is a separate effect. **Unsupported** without a surrogate switch and extra structure or a change to the rule model. A dummy switch plus an extra discovery interaction changes the player experience and is not equivalent to a single answer. Narrow could attach the existing answer check to an existing discovery effect. General could compose an answer condition and discovery effect. Each is one conceptual replacement if supported, but requires answer validation and secrecy for any action using it. Test river, stream, brook, wrong answer, question, multiple guesses, repeat, undo and that hidden answer strings never appear in public data.

## Recommendation and decision limits

Retain the existing switch and independent location model for the flashlight. Improve the assistant's explanation of accepted answers and derived facts. For the shed, compare an explicit one-level container policy with a broader property system using the full visibility and reach checks above. The observatory and plaque justify evaluating two narrowly scoped extensions: atomic checked changes and separating an answer check from its outcome. Do not infer that a universal property language is simpler from shorter sketches. Its rules for typing, conflicts, rollback, projection and validation are additional author and engine costs.

These estimates are a design aid. They do not establish author time saved, actual correction counts, runtime behavior or the cost of a larger format. Before selecting a schema, have an independent author produce executable drafts and revisions, count actual corrections and edits, and run the stated checks. Compare the same work with clearer guidance alone. Report ties and unsupported behaviors explicitly.

## Measured shed draft and in-memory revision

The first file contains two objects, a fixed chest and one portable ruby. Its ruby has one `inside` placement and the chest uses open-only reveal and access. A Python deep copy of that actual file was revised by appending one distinct sapphire object inside the same chest and changing the chest's `reveal` from `open` to `always`. The result contained three objects and both jewels retained the same container placement. These were two structural operations in the experiment. No action labels, contents lists or model prompts were changed. For an authored glass case, the chest's descriptive text also needs a prose edit to make the glass visible to the player. That edit was identified in review and was not made in the measured copy. The original file remains the one-jewel opaque draft.

Both adventure and command files parsed as JSON. The new container implementation is not present in this worktree, so the revised data and listed playthroughs have not been validated or executed. The count excludes the prose correction and does not measure elapsed author time or model usage. A second jewel also requires an authored decision about whether the original ruby remains the only winning item. The revision does not prove ambiguity handling or glass visibility works.

The local runner was attempted on the base route and stopped at validation with `objects.chest.container: unknown field`, as expected for the pre-implementation engine. Re-run it against the integrated implementation before calling the adventure playable.

### Integrated checks

After integration the three-command route succeeded. A newcomer also completed it by opening the chest, looking inside and combining pickup with travel. Opening, leaving and returning, and closing and reopening all preserved the correct contents. The automated variants cover two differently shaped rubies and a glass lid. Only the author decides which item wins. The sample uses the original ruby. The earlier estimates for the observatory and plaque remain paper comparisons.
