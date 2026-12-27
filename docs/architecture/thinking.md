# Thinking architecture

**Question.** Can a Game Master run a small prose module, honor a player's unusual idea and remember its consequences with one private notebook and a public scene? Start with a private rehearsal. Use the same world and same tests for both models. [Product intent](../requirements/thinking.md) · [Short rescue](../build-plans/04a-thinking-experiment/PLAN.md) · [Longer delivery](../build-plans/04b-incremental-notebook/PLAN.md).

## Division of labor

| Concern | Classic | Thinking trial |
| --- | --- | --- |
| Adventure | Validated JSON, named actions and effects | One complete Markdown module, including secrets |
| Interpretation and judgment | The model chooses one action. Code rules on it. | The model judges a plan, plays the cast and proposes the resulting record. |
| Author's constraints | Code can guarantee the combination lock | Plain instructions under test. An evaluator can detect a breach without preventing it. |
| Continuity | Typed game state and recent exchanges | A private notebook, a public scene and the last two exchanges |
| Shared responsibility | Session isolation, provider transport, accounting, valid response, durable turn and recovery | Same responsibilities. Reuse transport and metering now. Test local snapshots before connecting any database. |

Keep Classic playable on its own. Two different ways to run a story don't require two websites. Avoid coupling a small trial to Classic's parser, action vocabulary or hidden rules. Access to the model and paid services belongs outside the engine. Keep test scenarios, scoring and the module outside the player bundle.

## Before the first command

The loader reads a stable ID and public title from the two-line YAML header in [module.md](../../authoring/thinking/README.md). Only the normalized prose below it reaches the GM and contributes to the module hash. No heading in the prose is required. A Lantern submission supplies a separate public `listing.json`, just like Classic. Standalone play requires no listing.

A new game calls [start](../../engine/thinking/session.mjs) with the same GM used for play. Only the server can select the start phase. The GM sees an empty notebook, no current scene, no recent exchanges and no command. The GM may adapt the introduction and add private notes. The response must include a complete scene and a playing outcome. Illustrated games also start with no handout or solved puzzles.

Store the introduction, scene and notes as one snapshot. No player action, time, undo point or puzzle credit is consumed. The first two commands include the introduction for continuity. Long-lived facts belong in the notebook. An accepted retry or a resume reuses the stored snapshot. A new game costs a GM request, with the same reservation and one correction limit as a move. Failure leaves any prior game in place. See [decision 057](../decisions/057-thinking-opening.md).

## What happens on a command

1. Give the model its standing role, **the whole original module**, the saved notebook, current public scene, last two complete exchanges and current input, clearly separated. Never silently truncate a module.
2. The module describes the starting situation. The notebook records changes specific to this run. A rope tied to a beam is no longer in a pack. A claim by a visitor changes what a guard has heard, without making it true.
3. Respect the [execution lifecycle](execution-lifecycle.md). Resolve each step in order from its starting place, apply consequences, finish the move and check the ending before another step. Stop on refusal, interruption or ending. No timers or additional hooks in this fixture. A tool round trip is never an extra fictional action. Check these behaviors from outside the trial. This rehearsal does not implement arbitrary Classic rules.
4. Ask the Game Master to return the reply, ending status, notebook edits and public scene together. Every current Thinking game uses an ordered list of edits. Optional tool calls share a private draft until the final response. The editor can only change the current in-memory notebook. It has no shell, paths or access to other sessions.
5. Validate shape and limits, commit the full turn once. A declared win or loss closes play until recovery. Undo restores the prior notebook, scene and outcome, removing later unchanged exchanges as well. An unchanged turn has `edits: []` and `scene: null`. The harness compares text, so a rephrasing can consume an undo point. A JSON round trip in the tests confirms that the same request ID and command cannot commit twice in that snapshot. The terminal does not write saves. The player sees the reply and, when applicable, the victory or defeat label. When unsure the model can ask a question. A failed provider request leaves the prior state retryable.

## What the model receives

At startup and on each move the [adapter](../../game-server/thinking/game-master.mjs) starts with three messages. The order lets OpenAI reuse the work of reading the first two.

| Message | Role | Contents | Changes |
| --- | --- | --- | --- |
| 1 | developer | [Game Master instructions](../../game-server/thinking/game-master.md), including the JSON response contract | When the prompt changes |
| 2 | user | `module`, the complete private adventure, plus any offered `images`, `voices`, `narration` and `effects` | When the adventure changes |
| 3 | user | `phase`, optional `playerName`, `notebook`, `scene`, `recent` and, when relevant, `puzzlesSolved`, `cast` and `ambience`. Moves include `command` and initially `opening`. | Each request |
| Optional tool exchanges | function call and output | One notebook batch or a set of arithmetic expressions | Up to three calls combined |
| Last, only on correction | user | `correction` and `rejected` | One repair attempt |

For an opt-in [local playtest](../../authoring/PLAYTEST.md), the first message requests three short lists of private observations in a separate `playtest` field. The adapter removes that field before checking the game response or preparing a correction. Only the final accepted response reaches the local observer after the save. The CLI writes a private report outside the build. Missing observations or report errors never require an extra GM call. The player, notebook and saved game use their ordinary formats.

The GM compares the module with its ruling, including conflicts it resolved silently. The observer separately records counts, unpictured item positions and whether the task wording changed, including across Undo. Only a player tester can establish what the interface actually showed. A fresh reviewer compares the module and turn evidence before reading the GM’s suggestions.

The GM proposes creative variations at the opening and endings. Issues require evidence. Prior observations stay out of later requests. The reviewer groups repeats after play. Illustrated reports include filenames from the accepted public scene, available reverse view, nearby and carried objects and any handout revealed on that turn. Only the tester sees the rendered pictures. The GM receives the picture descriptions.

The sole [cache breakpoint](https://developers.openai.com/api/docs/guides/prompt-caching/) is at the end of message 2. We request the 30-minute option and derive a routing key from the first two messages. Even on a hit, the client sends the full request. A new player can reuse the same story without inheriting anyone's notebook. Undo and recovery read the local session. The service does not depend on a previous response ID.

The API format setting requests a JSON object. The developer message specifies the fields. The player's message contains only the data for this move. A correction keeps the original three messages and any private tool exchanges, then appends the rejected proposal and reason.

## What the player can see

After the opening, the model proposes either a complete public scene or `null` to retain the current one. It describes what the player knows after the last resolved step. This costs no extra tool call. The display is a summary. The model uses the notebook for private facts and corrections. No code infers the contents of a parcel or eligibility for a reward.

The [session](../../engine/thinking/session.mjs) accepts six fields for text play with bounded, single-line values. The adapter can detect a missing or malformed scene. It cannot detect a plausible spoiler or an incorrect exit within an allowed field. The browser reads the accepted scene from the same snapshot as the transcript. It never receives the notebook, rejected drafts or raw module. In the terminal, `:scene` reads the same summary without contacting the model.

### Illustrated browser play

The filename selects the renderer. The [WebM reader](../../game-server/thinking/webm.mjs) validates the container and VP9 headers and strips metadata without re-encoding. The playable bytes determine the story hash. The review revision also checks the original file. The [delivery helper](../../game-server/thinking/picture-response.mjs) serves a single byte range or privately revalidates a cached video only after the current save authorizes the picture. Stills retain their no-store policy. [Playback](../../player/thinking/video.mjs) is local to the player. It has no clock in the engine, separate GM action or sound channel. An optional `loopStart` in seconds on a WebM must be finite and within the clip, including zero and excluding its duration. The public view includes `loopStarts` only for authorized files with this setting. Absent entries play once and hold. Zero uses native looping. For a positive value the player seeks to that time at each end, resuming only while visible. Replay restarts the same element at zero. Only a manual replay of the front location can repeat the current event. It uses the current revision and respects Narration/SFX. Music and speech keep their positions. Re-entry after Undo may start it again. These settings stay out of model requests and playback position stays out of saves.

For an illustrated story, [the loader](../../game-server/thinking/illustrations.mjs) checks the author’s folder at startup and hashes the manifest and pictures with the module. The cached request includes filenames, picture types, private selection guidance and the names of the exit markers for each scene. The model sees no image bytes. The browser receives the selected pictures’ references, public text alternatives and applicable markers. Players can switch to an available reverse view locally. Journal and Storybook share one rendering path.

- The GM selects the initial and subsequent pictures from the same catalog. A full replacement scene adds `image` and `visibleObjects`. Its inventory and visible objects use `{name,image}`. A null picture leaves a named item. An unchanged scene can still accompany a `handout` on the move.
- The adapter checks both the kind and the exact name before accepting the entire response. An invalid selection can trigger the ordinary private repair. A valid but premature revelation is a playtest failure the validator cannot recognize.
- On an illustrated move the GM can identify an examined object by its exact image filename in `examined`. The engine snapshots the public name and image from the resulting scene or, if absent, the preceding scene, including inventory. Unmatched filenames are ignored. A handout takes priority. A repeat view of an existing object creates no checkpoint on its own.
- The development server uses `/api/thinking/images/{story}/{filename}`. The packaged preview and hosted handler use `/api/thinking?story={story}&file={filename}`. Both check the session and saved version. Serve only pictures in the current scene or handouts and examined pictures in retained moves. Undo withdraws access with the same snapshot. A handout by itself counts as a change.
- Opening a picture is local to the interface. Examine, Pick up, Drop and Use on submit normal moves with the existing revision and request ID rules. Dropping on another object uses both public names. Dropping on the opposite heading or background transfers the object if the Game Master agrees. The button and inventory drop both send `Pick up "object name"` to distinguish a pickup from choosing a route. The client knows no recipes.
- An illustrated reply can add up to four short public labels in `newlySolved`. The session discards repeated labels after trimming and ignoring case. Accepted labels stay on their turns. The browser numbers the complete history and the model sees the most recent 32 labels in `puzzlesSolved`. A new label alone can establish an undo point. The list never triggers an ending.
- Illustrated exits pair a public `label` with a `marker` name or `null`. The model receives the available names per location, including any on the reverse or a related handout. The adapter clears absent, unknown and repeated marker assignments. The session validates the pairs and saves them for undo. Text-only exits remain strings.
- The server looks up markers by exact name. It sends the browser plain exit labels and the positions of active doors, withholding controls with duplicate labels. Use only the current scene and handouts in surviving history from the current location. Selecting the door or its list button sends the same request.
- The server matches each illustration’s optional `objectTargets` by object illustration to one visible entry with an unambiguous name. Only the list index and rectangle reach the browser. The browser uses the entry’s current name for Examine and Use. The Game Master gets the ordinary command without any coordinates.
- A reverse view is local to presentation. Require exactly one matching front picture and visible object combination, with every marked route known. Apply the same check to image retrieval. Only the selected reverse view becomes readable. Changing facing makes no game request.

The [mobile layout](../../player/thinking/mobile.mjs) uses the visual viewport to respond to the keyboard. It moves existing controls into a Notes dialog and restores their positions when the player widens the window or leaves illustrated play. The full exit list remains in Notes. A text shortcut disappears only while its corresponding door is on the loaded location illustration. The picture and percentage targets share an uncropped box.

The [voice player](../../player/thinking/voice.mjs) estimates the current phrase from the audio clock and word counts. It uses 150 words per minute until the duration is known, then spreads the remaining words across the remaining time. It scrolls only the transcript. Manual scrolling suspends following until the reader asks to resume.

See the [author example](../../authoring/thinking/README.md#illustrate-your-adventure) and [decision 045](../decisions/045-illustrated-thinking.md).

## How a single response updates several facts

Suppose the player says “Leave the pole here and take the parcel.” The last two exchanges may have been about the bridge. The saved notebook still says who has what.

```text
Location: Bridge End
Pole: player
Parcel: beside sign
Promise: return pole to Kit
```

The model sends one proposal. It chooses the edits as well as the words the player will see.

```json
{
  "reply": "You prop the pole against the sign and pick up the parcel.",
  "edits": [
    {"find":"Pole: player","replace":"Pole: beside sign"},
    {"pattern":"^(Parcel: ).+$","replace":"$1player"}
  ],
  "scene": {
    "location": "Bridge End",
    "description": "The borrowed pole leans against the sign in the rain.",
    "exits": ["West to the Night Post", "East to the Repair Shed", "North to the Observatory"],
    "inventory": ["Sealed blue parcel"],
    "objective": "Deliver the parcel to Dr. Vale and bring Una proof",
    "optionalObjectives": []
  },
  "outcome":"playing"
}
```

[The editor](../../engine/thinking/notebook-edits.mjs) changes the pole line first. The pattern matches the entire parcel line. The parentheses capture `Parcel: `, and `$1` puts that label back before `player`. The promise survives word for word. On the next command, the model reads the full updated notebook. Labels are a convention the model can invent for the story. The harness knows nothing about parcels.

| Edit | Meaning |
| --- | --- |
| `{"append":"Kit has seen the letter."}` | Add a nonblank passage on a new line. This can start an empty notebook. |
| `{"find":"sealed","replace":"open"}` | Change exactly one literal passage. Dollar signs are ordinary text here. |
| `{"pattern":"^Debt: .+$","replace":""}` | Remove the matching passage. An empty replacement also deletes a literal match. Include the newline to remove the line break. |
| `{"write":"Location: Dock"}` | Replace everything. Use alone to initialize or compact the record. |
| `[]` as the edit list | Leave all notes untouched. A question can still receive a reply. |

The model supplies data. It cannot run code. A search must match one nonempty passage, including when checking for overlapping matches. For example, `aa` occurs twice in `aaa`. Patterns use RE2JS multiline matching with LF line boundaries and no surrounding slashes. Double backslashes in JSON. Use `$1` to `$9` for participating groups and `$$` for a literal dollar. The editor rejects `$10`, absent captures, counted repeats, inline flags, lookaround, pattern backreferences, brace escapes and nested character classes. It permits ordinary captures and `(?:...)`. The guard limits nesting to eight levels, captures to nine, simple quantifiers to sixteen and compiled program size to 256.

A batch holds at most 12 edits. Lengths count UTF-16 units. A pattern can use 240. An append, literal search, replacement template or expanded replacement can use 1,000 each. Every intermediate notebook must fit 8,000. Only the completed batch trims outer whitespace. An untouched notebook can be empty. A changed notebook must end nonblank and contain complete Unicode characters. This catches an accidental deletion of the entire record. An empty edit list preserves the previous notebook. The public reply limit remains 4,000.

**When an edit or scene fails validation**, discard that final batch, retaining the last successful private preview. [The adapter](../../game-server/thinking/game-master.mjs) sends the original request again with the rejected proposal, a short reason and, for edit errors, the edit number starting at one. Zero marks a problem with the whole list. The model gets one chance to supply a complete corrected response. Only acceptance creates history or a checkpoint. A second rejection, invalid outer reply, missing receipt or lost connection leaves the previous session intact. A paid attempt still counts against the meter. We verify the text operation. Whether a handoff was possible is still the Game Master's judgment.

## Optional tools during a Thinking turn

One opening or command permits three serial calls in total. A rejected batch or arithmetic error counts. A preview uses the ordinary editor on a scratch copy. Only successful previews update it. A final empty edit list accepts the draft. Every accepted change commits together and Undo rolls it all back. No draft escapes a failed move. The private audit distinguishes preview operations from the final batch.

The calculator accepts up to eight independent named expressions with at most 64 tokens each. Numbers push values. Binary operators use the older operand on the left. Division by zero, missing operands, extra results and magnitudes above the safe integer bound are errors. Decimal arithmetic uses JavaScript numbers. The calculator changes no state.

After three tools the next response must be final. At most one repair follows, with tools disabled. This bounds one turn at five model requests. Each is reserved separately. Storage leases cover the full round trip, including assistant mode.

## When to add a tool

First ask whether the module makes intent clear and whether the model saw the right record. Test the same situation on stronger and cheaper models. If an explicit promise still fails, isolate the smallest check. A private combination verifier could withhold a code, while an object transfer could prevent duplicate ownership. Avoid carrying over a complete rules engine to fix one failure. No such capability is assumed in the minimum trial.

## Browser rehearsal

[The Thinking interface](../../scripts/thinking/) is a local companion to Classic. The browser requests an allowlisted story from a loopback service. It sees the opening, current scene, moves, replies, outcome and recovery controls. The inventory comes directly from the public scene. The [Markdown instructions](../../game-server/thinking/game-master.md) define what the model sees. The whole private module travels to the model on every request.

The local server offers [three Game Master choices](../../game-server/thinking/browser-model.mjs). The browser remembers the model and a separate Fast mode preference. The server records both, includes them in the retry fingerprint and applies them to every request for that move. Switching requires no model call and leaves the saved game intact. All choices share one play allowance. The [meter](../../game-server/providers/local-model.mjs) reserves the requested rate and settles the returned tier, including a downgrade to Standard. See [decision 046](../decisions/046-thinking-browser-moves.md).

The bundled player starts both kinds of adventure without asking for or storing a name. Other clients can supply an optional `playerName`. Existing saves keep their original names. Thinking sends a saved name with the current command, outside the shared prompt cache.

An opaque cookie identifies a browser. A random revision identifies the current snapshot. The service reserves the revision before asking the model and checks it when committing. A retry of an accepted request returns the current view without repeating the move, even after undo. Incompatible module versions require a fresh start. A failed model turn consumes no fictional time. If the provider charge is unknown, that game is paused.

The [Thinking client](../../player/thinking/requests.mjs) bounds the wait for the complete response. If the connection drops or the server is still busy, the player retains the pending ID and body. Try again checks that same request. A confirmed failed opening releases the pending request and allows a fresh attempt. Show the first recovered opening with the selected audio preferences. Restoring a save or replaying a move receipt leaves one-time effects silent.

The local store commits each new state and its diagnostic event together. The reviewer reads a separate private copy. A failed copy cannot roll back a committed action. No private story or diagnostic data enters the Classic package. The [comparison runner](../../scripts/shared/compare-modes.mjs) uses the same player commands on the two separate paths. It never supplies the expected outcomes to the Game Master.

## Thinking media

Authoring files, private briefings and playtest reports use [the same collection names](../../authoring/thinking/MODULE.md#images-voices-narration-and-sound-effects). The stable prefix supplies arrays of choices as `images`, `voices`, `narration` and `effects`. Only live narration requests need voice choices. The changing frame includes `cast` with the narrator, character assignments and host capabilities, and `ambience` with the current loop. A private selection description never grants game permissions.

The response uses the existing scene and handout fields for images, `performance.reply` and `performance.images` for acting directions, and `effects.ambience` and `effects.event` for sound effects. Public state exposes authorized image references, narration availability and opaque effect availability. An effects-only game advertises no speech. Build from the validated data and listed files, never from unchecked JSON text. See [the media decision](../decisions/060-thinking-media.md).

## Optional speech

Local previews, embedded apps and hosts can enable [spoken performances](../decisions/058-spoken-thinking.md). A [cast](../decisions/059-thinking-cast.md) gives the GM a narrator, optional character voices and descriptions. The current turn supplies private casting context outside the shared prompt prefix. The GM includes acting directions in its ordinary reply. The server saves recognized directions privately alongside the accepted turn. Undo restores the earlier performance history. Design reservations stay spent.

Play sends the saved revision and a reference to a reply, object or handout. The [server](../../game-server/thinking/voice.mjs) checks the reference against the current save and selects the words. The [narration list](../../game-server/thinking/narration.mjs) ties named MP3s to the story hash. The GM gets reply choices and selects recordings by file in spoken order. Resolve each choice to an exact span before saving. Object and handout clips reference the public `caption` of an authorized image for their script. Image availability depends on membership in the public view. A missing caption leaves the file listed with a null value. A live GM can provide a public object quote from an accepted reply. Undo removes quotes with the discarded turns. Unmarked gaps default to the narrator. Complete recordings play without a speech provider. For a mix, the adapter inserts local bytes into the stream and reserves only live requests. The cache key includes the ordered clip digests, live performers and words. See [061](../decisions/061-thinking-narration.md). The host can offer a synced voice library and explicitly authorize new designs. Listening costs no game step and leaves the save unchanged even if playback fails.

A newly mounted front location video can defer the automatic speech request. The existing video player releases it on the first transition to a repeating tail or a held frame. Whole-file loops do not wait. A stalled clip releases the wait after four seconds without progress. A menu or hidden tab pauses that clock. Mute, a new action or manual Play cancels the pending reading. Effects and the transcript remain independent of this wait.

After an MP3 stream starts, the HTTP status is already fixed. A multipart reading can supply an opaque `X-Narration-Id`. If the stream breaks, the player can send that ID as `check` in place of the reading target on a speak request. This only checks for a recent limit refusal in the same session and revision. It cannot start synthesis. The server remembers up to 32 such refusals per provider and honors checks for one minute. A missed check, including one routed to a different worker, leaves the ordinary playback error. The private playtest log records the part number, reason and provider status when available.

The [local playtest history](../../toolkit/playtest-history.mjs) appends voice choices alongside picture observations. Playback records refer to the accepted turn by sequence number. A late completion stays with its original revision and cannot become the parent of a move. See [how to read the history](../../authoring/PLAYTEST.md#check-narrator-and-character-voices).

## Optional sound effects

The [effects loader](../../game-server/thinking/effects.mjs) binds approved MP3s and descriptions to the story hash. The GM sees the list and the current ambience alongside its usual request. Its optional `effects` choice is presentation data. The server saves one frame per accepted turn, restores ambience on Undo and discards the event. An omitted loop continues in the same location. Changing location requires a new selection and an ending clears the loop. The token depends only on the playthrough and filename. Choosing the same track at the new location preserves playback. Music and environmental recordings share this path.

The browser sees the available channel types, an opaque loop identifier and event availability. The same session and revision checks as speech protect requests for the current ambience or event. A request cannot name an arbitrary file. The [Audio controls](../../player/thinking/voice.mjs) remember two mute settings and one background level. Speech uses the device volume. Events play at 55% and the background at 5%, 20% or 40%, with 20% as the default. Speech halves both effects levels. Each channel defaults to on, respects an earlier explicit mute and keeps its choice for the life of the page when storage is blocked. The [effects player](../../player/thinking/effects.mjs) plays an event once on a new turn and fades effects down during speech and back up afterwards, keeping the audio elements playing. It uses Web Audio gain on fixed-volume devices where available. See [062](../decisions/062-thinking-backgrounds.md). Only the [authoring command](../../toolkit/effects.mjs) can request new effects from a provider. See [the author guide](../../authoring/thinking/EFFECTS.md) and [playtest checks](../../authoring/PLAYTEST.md#check-sound-effects).

## Why ordered edits

The [first experiment](../build-plans/04a-thinking-experiment/RESULTS.md) showed that a short story worked with a replacement string. Copying a dense record exceeded the output allowance. An editor call and readback solved that problem at the cost of additional requests. [Ordered edits](../build-plans/04b-incremental-notebook/RESULTS.md) retained the record in one response. Earlier experiments are available at Git revision 321c1b9.
