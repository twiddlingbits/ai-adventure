# 045 · Let the Game Master choose prepared pictures by filename

Accepted for local Thinking play. Extends [044 · Scene and voice](044-thinking-scene-and-voice.md) and [043 · Prompt cache](043-thinking-cache.md).

## Why

The [kitchen comparison](../build-plans/04g-thinking-illustrations/RESULTS.md) helped us choose two visual treatments. A painting can establish a place while the objects below it change hands. A page from an almanac belongs to a particular moment. Both can carry evidence. Giving the model another action to call just to show a picture would add a round trip to a move it already understands.

## Decision

The author selects one theme and supplies the opening view and a private catalog of prepared images. Each filename is unique within a story and serves as the complete reference. A second ID would give the author another name to keep in sync. Renaming a file requires updating its references and creates a new story version.

Send the catalog descriptions with the stable part of the existing request. In the same JSON as the reply and notebook edits, the model can update the persistent scene and attach a handout to a turn. A lit smoker changes its picture. A borrowed cap can be named even if it has no picture. One interface renders both Journal and Storybook. Theme choice is presentation only. Browsers see just the selected filenames and equivalent public image text.

The same location can have several illustrations. A pear branch with bees and the same branch without them are both location images. The model selects the one that matches the final state. No extra property or event is required.

Opening a picture is always free. Examining, taking or dropping requires a separate explicit gesture or command. Dragging an object between the location and inventory submits the same request as typing. Both paths ask the Game Master to rule on it and wait for the resulting scene.

**Playtest amendment.** An author may mark a visible door with an arrow. The server uses the current scene to decide which markers correspond to a single known exit. Only those markers reach the browser. An arrow submits the same travel request as its exit button. The rest of the painting still opens a free close-up. Coordinates belong to the artwork and stay out of the model request.

The server checks catalog membership and purpose, then commits everything together. Derive access from the saved scene and handouts still in that session’s transcript. Undo naturally removes a discovery when its turn disappears. Fetching or enlarging an image has no effect on play. An undo can withdraw access to a file but cannot make somebody forget a clue they saw.

The model decides *when* the story warrants showing an image. A valid handout returned too early is a Game Master error. Evaluate it with realistic commands. Do not build another story interpreter to predict that decision. Keep text games and the terminal path simple.

## Verification

Follow the [04G.1 plan](../build-plans/04g1-illustrated-thinking/PLAN.md). Test the author’s starting view, image changes, gated retrieval, accessible handouts, correction, interruption, undo, restart, theme parity and live play. Never send private descriptions to the browser.
