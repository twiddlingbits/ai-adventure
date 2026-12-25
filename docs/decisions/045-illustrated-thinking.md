# 045 · Let the Game Master choose prepared pictures by filename

[062](062-thinking-backgrounds.md) supersedes this record on public image captions.

[Decision 057](057-thinking-opening.md) supersedes this record on the authored opening picture choices.

Accepted for local Thinking play. Extends [044 · Scene and voice](044-thinking-scene-and-voice.md) and [043 · Prompt cache](043-thinking-cache.md).

## Why

The [kitchen comparison](../build-plans/04g-thinking-illustrations/RESULTS.md) helped us choose two visual treatments. A location illustration can establish a place while the objects below it change hands. A page from an almanac belongs to a particular moment. Both can carry evidence. Giving the model another action to call just to show a picture would add a round trip to a move it already understands.

## Decision

The author selects one theme and supplies the opening view and a private catalog of prepared images. Each filename is unique within a story and serves as the complete reference. A second ID would give the author another name to keep in sync. Renaming a file requires updating its references and creates a new story version.

Send the catalog descriptions with the stable part of the existing request. In the same JSON as the reply and notebook edits, the model can update the persistent scene and attach a handout to a turn. A lit smoker changes its picture. A borrowed cap can be named even if it has no picture. One interface renders both Journal and Storybook. Theme choice is presentation only. Browsers see just the selected filenames and equivalent public image text.

The same location can have several illustrations. A pear branch with bees and the same branch without them are both location images. The model selects the one that matches the final state. No extra property or event is required.

Opening a picture is always free. Examining, taking or dropping requires a separate explicit gesture or command. Dragging an object between the location and inventory submits the same request as typing. Both paths ask the Game Master to rule on it and wait for the resulting scene.

**Playtest amendment.** The gate and the badger gap both lead east. A direction alone is ambiguous, and the Game Master can describe the same route differently between visits. Give it the marker names available on each location illustration. It pairs each known exit's label with a name or `null` in its existing scene response. The server validates the pairing without interpreting the prose. Only the label and the applicable doorway positions reach the player. Clicking the door sends the same travel request as its exit button. Clicking unmarked scenery opens a free close-up.

**Interactive objects.** Reuse one author-defined area for the free object viewer and [Use on](046-thinking-browser-moves.md). Match the picture to a single visible object in the current scene. Only show the label on hover, focus or drag. Selecting an object anywhere opens the same viewer, so a player who wants a closer look can do that without spending a move. Where a door overlaps an object, the door takes priority on click and the object takes priority during a drag.

A handout can carry a door while the player can still travel from there. An optional reverse view can put the gate behind the player while the pear tree stays in front. Choose that view using the current location, visible objects and known route markers. Keep the coordinates and reverse artwork out of the model request. Turning around only changes the view.

The server checks catalog membership and purpose, then commits everything together. Derive access from the saved scene and handouts still in that session’s transcript. Undo naturally removes a discovery when its turn disappears. Fetching or enlarging an image has no effect on play. An undo can withdraw access to a file but cannot make somebody forget a clue they saw.

The model decides *when* the story warrants showing an image. A valid handout returned too early is a Game Master error. Evaluate it with realistic commands. Do not build another story interpreter to predict that decision. Keep text games and the terminal path simple.

## Verification

Follow the [04G.1 plan](../build-plans/04g1-illustrated-thinking/PLAN.md). Test the author’s starting view, image changes, gated retrieval, accessible handouts, correction, interruption, undo, restart, theme parity and live play. Never send private descriptions to the browser.
