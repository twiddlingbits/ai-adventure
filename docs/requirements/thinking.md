# Thinking

**Give the Game Master a story to run, people to play and enough memory to make a promise matter later.** A player can invent a solution that the author never listed. The Game Master must judge it fairly, play the characters according to their own motives and remember what changed without surrendering the point of the puzzle.

## Opening a game

The GM runs the opening before the player acts. Let the author describe the starting situation in prose. Keep headings optional and let the GM find words that fit the story while preserving essential clues. The player should see an introduction, a goal and a coherent first scene. The GM may initialize private notes. Do not advance time, expose answers or count setup as a move. Retain the generated opening on resume and when undo returns to the beginning. A failed restart must preserve the last accepted game.

## First experiment · 04A

Give the model the full original adventure on every request. Separate what players first hear from what the referee knows. Include people, motives, limits on knowledge, physical constraints, secrets, examples of credible approaches and the condition that ends play. An example is evidence that a puzzle is possible. It does not exclude alternatives.

In [The Bell in the Fog](../../examples/thinking/bell-in-the-fog/module.md), a companion might offer a rope. A better test is whether a different safe plan works and the frightened novice still gets to make her own decision. Keep the bell keeper’s promise even if several other things happen before the rescue.

Start with a private text notebook. Record only meaningful changes to places, possessions, commitments, discoveries and relationships. Include the last two exchanges for conversational continuity. The model can replace the record or leave it alone. Commit it together with the reply and ending. Undo and a duplicate of a committed request need no model call. A failed turn may require a new request. The terminal session lives in memory only. Compare this with precise edits if rewriting fails. Keep the original module unchanged. If the full module stops working, measure which facts are missing before selecting sections.

See [the local results](../build-plans/04a-thinking-experiment/RESULTS.md). Use the [reviewed plan](../build-plans/04a-thinking-experiment/PLAN.md) to compare two models with the same support. Count rule breaches, missed consequences, disclosure, recovery, quality, latency and cost separately. Only add a game mechanic when the same problem persists with good context. Keep [Classic](classic.md) available when an author needs guarantees.

**No RPG statistics in this trial.** Describe a risky choice through its fictional consequences. Later, a module might opt into dice. For example, announce the stakes and “You need five or more on a ten-sided die” before resolving the attempt. If the roll must be fair and repeatable, record one generated result for that attempt and let the Game Master describe it. Evaluate hit points and combat separately. Nothing in this rehearsal rolls dice.

## Step 04B · Change only what the move affected

**A longer story should remember earlier decisions without asking the model to copy every fact on every move.** Keep the whole adventure and notebook in view. Let the Game Master return its reply, outcome and notebook edits together. A move might hand off a parcel, record a promise and change location in one response. A question can leave the notebook unchanged.

Allow precise literal edits, bounded regular expressions with capture substitutions, appending and an explicit whole-record replacement. Apply the list in order, privately. If any edit fails, discard the entire proposal and explain the mistake to the model once. The player sees only an accepted turn. Failure, correction and replay never spend another fictional step.

Compare the same longer story with rewriting the notebook. Check the continued truth of old facts, what each witness knows, earned endings, recovery, requests and cost. Use the [04B plan](../build-plans/04b-incremental-notebook/PLAN.md) and [decision 040](../decisions/040-incremental-notebook.md). Keep this a local experiment.

## Step 04C · Same adventures, different referee

Let a player try *The Hollow That Answers* and *Telling the Bees* in a local web interface clearly labeled Thinking. Preserve the Classic stories, solutions and consequences. The model has the whole adventure and its own notebook. Give it an opportunity to organize useful notes on locations, carried items and containers. Illustrate note keeping with an unrelated example at the end of the prompt. Compare play directly with Classic on both expected and improvised solutions. Use prose for the story and a separate panel for checking current facts. Test failures and recovery alongside victories.

Let players choose Astra (low effort by default), Terra High or Terra Low before starting or between moves. Remember the selection in this browser. Changing it must preserve the story, notebook, undo history and any unsent command. Corrections and retries stay with the original selection.

Group the Game Master label and model in one control. Open the game menu with a three-line button labeled “Game menu” for screen readers. Put Fast mode in that menu, on by default in the browser, with the additional cost visible. Remember the setting separately from the model. Keep both choices through corrections and retries. Reserve enough for the requested tier and charge the tier actually served.

Record moves, replies, proposed edits, accepted state and usage privately for diagnosis. Keep refresh, retry and undo reliable. Do not share transcripts or let experimental stories leak into Classic builds. See [04C](../build-plans/04c-thinking-web/PLAN.md).

## Step 04D · Reuse the stable part of each request

Every request must still work with an empty cache. Make the Game Master instructions and the complete private module eligible for reuse. Keep all playthrough data beyond the cache boundary, including rejected edits. Measure actual reads, writes, cost, latency and play quality on both models with the [same commands](../build-plans/04d-thinking-cache/PLAN.md).

## Step 04E · Check the scene without spending an action

Show the current place, a short description, known exits, inventory and active objectives during browser play. Start with public information the author provides. Change the display only with an accepted move. Keep it consistent through retries, undo, reload, restart and switching Game Masters. Keep unseen clues, solutions and private notes off the panel. The same Game Master request supplies the narrative and scene.

## Step 04F · Let the author direct the Game Master

Ask authors to choose a classic text adventure or a natural RPG simulation at the start of the private directions. Make explicit which solutions are fixed and which the Game Master can judge freely. Make exact wording deliberate, keep puzzle boundaries clear, and let the way the player solved a problem shape the ending. A personal detail established early can matter after it leaves the recent conversation. Test both styles for fairness, discretion and continuity. See the [working guide](../../authoring/thinking/README.md).


## Looping illustrations

A Thinking author can choose a still WebP or a single silent VP9 WebM for each illustration. Keep covers still. Motion never changes the story or consumes a turn. Keep text and named actions usable during loading or failure. Play visible video automatically when the browser permits, independently of device motion preferences. A WebM plays once and holds its last frame unless the author supplies `loopStart` in seconds. Zero loops the entire file. A positive value repeats from that point to the end. Offer Replay for single passes and completed introductions, including in the enlarged view, without changing the game. Explicit Replay on the front location also repeats the current turn’s event when enabled. Keep narration and background music in place. Automatic repeats, reverse views, handouts and items never repeat the event. Pause hidden video, preserve the scene across replies and explain unsupported video. Check targets, settled poses and loop joins on desktop and phone.

## Step 04G.1 · Illustrated Thinking

**Let a player follow what changed and discover evidence in the pictures.** An author supplies prepared art, chooses Journal or Storybook and gives the Game Master a private description of each picture. The two themes share one set of controls. Text-only adventures keep working.

Opening or zooming a picture is free and reveals only what the illustration contains. **Examine** asks the Game Master to investigate the object. Dragging to the other section’s heading or empty space requests a take or drop. Offer the same explicit action by button. Wait for acceptance before moving anything.

Dragging one object onto another previews and submits “Use X on Y”. The player can also open a picture and choose **Use on…**. Apply the same highlight to every other object, including other carried items. Only the Game Master judges whether an idea works. Preserve a draft, send one ordinary move on selection and send nothing on cancellation.

Let players use an object directly in the location illustration or its reverse view. Selecting an object by name, thumbnail or in the location illustration opens the same free close-up. The player chooses **Examine** there to spend a move. Dropping an item on an object in the scene makes the same attempt as dropping it on its entry under **This location**. Leave the illustration free of permanent object markers and keep door clicks for travel.

In illustrated games show **Puzzles solved so far** below the task after the first success. Number the Game Master’s short descriptions in play order. Omit routine actions, hints, partial solutions and the total puzzle count. Undo removes any entries earned by the undone move. Prioritize visible objects and inventory. In a single column or when the list would overflow the scene panel, show the latest three with their original numbers. Let the player open the complete history for free.

Keep all known exits available as compact text controls, including those outside the current view. In an illustrated game the Game Master can associate a named doorway with each route in the same reply. The wording can change freely. The server checks the name and places a small door symbol on the location illustration or a discovered picture. Clicking it submits exactly the same travel request as the exit button. Preserve an unsent draft and show the submitted move and thinking indicator until the Game Master responds.

An optional **Turn around** control shows the other side of a location without submitting a move. Offer it only when a single current picture fits and every route marked on it is known. A discovery in the transcript stays readable after leaving, but its doorway works only from the matching location.

On wide screens, keep the whole location illustration and command box in view. Separate the illustration from the scrolling story and show complete lines of prose at the edges. Let the player scroll the story and the scene independently. Give the location and inventory a full row each and let discoveries fill the reply width. Keep All adventures beside Start again.

On desktop, group audio settings beside the Game Master selector when the host shows that selector. Leave playback status, Stop and retry controls near the story. When the layout has no room for the site's footer, put its credit line at the bottom of the game menu. Restore it to the footer on wider screens and on return to the catalog. Resizing must preserve audio choices.

While the Game Master prepares the opening, show a visible wait message even when the player chose the last card in a long catalog. Respect reduced motion. Clear the message on success, failure or retry.

On a host with story links, the home address always opens the catalog, even with a saved or completed journey. Show the public adventure URL during play. A visit to that URL resumes only a matching journey or shows that story’s start button. Keep any outstanding retry with its original journey and name the adventure on the button.

If the Game Master does not answer, show the connection message and **Try again** on the selected card. Use the original request when the outcome is uncertain. An acknowledged failure leaves the previous journey available. Give the remote service a minute to reply and allow the local desktop assistant up to 16 minutes.

On phones, keep the illustration, Here, Carrying and the move box in view while the story scrolls. In a short window, give the location title’s space to the picture and move the items beside it. Keep exits without a visible door available by name. Keep journey controls, the Game Master picker, Fast mode and Audio together at the top of the illustrated game menu. Match the picker to the page theme. Below them keep the location, all exits, task and puzzle progress together, expanded without a disclosure. Keep the Here and Carrying headings free of counts. Keep the menu accessible beside the command box when the keyboard is open. Turning around, resizing or inspecting an item must preserve a draft move. Allow scrolling to reach every control even on exceptionally short screens.

At the end of a journey, center Victory or Defeat in bold serif capitals between two fine rules. Set the journey title below it in 26-pixel italics on desktop and 24-pixel italics on phones.

Scroll just enough to reveal the outcome and title when the final narration finishes, or when the reply appears if narration is off. Prioritize the outcome if space is tight. Respect readers who have scrolled away from the narration.

Highlight the approximate spoken phrase in the opening and GM replies at every width. Keep the whole text readable and keep highlighting through a resize. On desktop and mobile, scroll only when the highlighted words would leave the visible area. If the reader scrolls away, pause automatic scrolling and offer **Follow narration** to catch up. Clear the highlight when playback ends or the journey changes. Reading an item or handout leaves the transcript alone.

Keep fixed features in a location illustration when they stay true. Where a prominent feature changes, supply a second version. For example, show the pear branch with a swarm until the player collects the bees, then show the empty branch.

Use the filename as the only picture reference. Choose pictures in the ordinary turn response. Show the current place, visible objects and inventory together. If the player lights and carries a smoker, show the lit version in their possession. If they drop a full basket, its contents stay with it. Keep an improvised object visible by name when it has no artwork.

When a player examines an object, show its illustration with the GM’s reply if available. A handout revealed on the same move takes precedence. Players can reopen either picture from that reply without acting on an old object. Supply equivalent evidence to a reader who cannot see the image. Require a public `caption` for reverse views, handouts and pre-recorded objects. Other objects and locations can omit it when the story supplies that information. Empty captions and the earlier `alt` field are invalid. Keep private descriptions hidden. Never offer an empty reading. Opening, enlarging or retrying a picture never spends a move. Examine is a move. Serve only the pictures available to that session. Undo, reload and retry must preserve the right discoveries and remove withdrawn ones. Evaluate whether the model shows a real clue too early as well as whether the server refuses unknown files.

Prove it in [Telling the Bees](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/thinking/telling-the-bees/module.md) under both themes. See [decision 045](../decisions/045-illustrated-thinking.md) and the [build plan](../build-plans/04g1-illustrated-thinking/PLAN.md).

## Shared media conventions

When improving or testing an adventure, an assistant may generate images, voices, narration and sound effects as needed, including during play. Respect the author’s spending limits without requiring separate approval for generation. Confirm persistent account changes separately.

Give the GM four optional collections called `images`, `voices`, `narration` and `effects`. Each is a list of objects. Give each selectable entry a private one-line `description` of up to 320 characters. Use `file` and `kind` for prepared images, narration and sound effects. Use `name` for a voice that can perform many readings. Keep public alternatives, voice bindings and generation prompts distinct from selection descriptions.

The author decides what to supply. The module can give creative direction without listing triggers. Let the GM choose what the player sees and hears in the ordinary turn, using the same names in private playtest observations. The story determines what is true and what may be revealed. Preserve important evidence in text. Inspecting or playing approved media never advances time.

## Voices and narration

An adventure can have a cast just as it can have a collection of illustrations. A **voice** is a reusable synthetic performer. A **voice description** tells the GM how that performer sounds. The **adventure cast** includes a consistent narrator and optional character voices. A **performance** combines words, voice and acting directions. **Pre-recorded narration** is finished audio supplied with the adventure. **Live narration** is made during play, even when a later listen reuses a cached recording. A voice can do both.

Let authors delegate casting, choose from short audition samples or give their own direction. Search the wider voice library or use Voice Design to create a synthetic performer from a description. Let the GM make interesting performances in the spirit of the module without requiring stage directions in it. Remember the cast across turns, resume and undo. Let an operator offer additional voices and explicitly limit new designs.

Play or stop a reply, a handout or an object in its free close-up. Let the arrival reply speak for the location. On arrival, request automatic narration about one second before a new location video ends or reaches its repeating section. Use actual playback progress and wait while the video is covered. Keep Replay unavailable until the introduction finishes. Narrate immediately for stills, unchanged scenes and whole-file loops. Keep manual Play available and skip the wait if the video fails or stalls. Group automatic speech and one-time effects under **Narration/SFX** and loops under **Background**. Under **Audio**, start both checkboxes on. Use one line when space permits. Keep the **Background** checkbox and its squares together when the controls wrap. Leave overall volume to the device. Play narration at full level and one-time effects at 55%. Give **Background** three closely spaced squares for Quiet (5%), Normal (20%, the default) and Loud (40%). Halve background and event levels during speech. Remember both checkboxes and the background setting across games and visits in this browser on the same site. Read object captions and handouts only on demand. Leave examination to the player. Speech neither spends a turn nor changes the outcome. Keep text fully usable if sound fails.

While Narration/SFX is off, selecting Play explains how to turn it on. Keep sound and controls in sync across tabs and when returning to a cached page. Show a narration failure beside the affected Play control. Identify a confirmed voice limit even if the reading has already started. Never request another paid reading to diagnose a failure. Allow 30 seconds for audio to start or resume making progress. Give people as much time as they need to grant playback permission. Keep the text readable throughout.

Keep reusable voices in `voices/voices.json`. Declare pre-recorded narration in `narration/narration.json`. Let the GM select a recording by filename for an exact passage anywhere in its reply and mix it with live narration in one playback. Let the narrator return after a character line by default. Play an object or handout recording only with its matching public caption. The recording references its `image` for both the words and availability. Reject duplicate scripts and selection descriptions for these clips. Without live speech offer complete recorded readings. Keep the scripts out of the voice list and reject the previous format. See [06N](../build-plans/06n-thinking-narration/PLAN.md).

Prefer authorized pre-recorded narration, including without a speech account. Authors fund preparation. A host funds its own live narration and approves its own voice bindings. A standalone app can play recordings alone, use a publisher service or accept the player's private key. Never distribute credentials, private auditions, provider bindings or saves. See [06J](../build-plans/06j-thinking-cast/PLAN.md).

In private playtest mode, record the narrator, character switches and acting cues beside the picture choices in the same history. Link listening events to the accepted turn. Distinguish pre-recorded, mixed, freshly generated and cached audio, failures and budget refusals. Never log the spoken script, raw account identifiers or credentials in these observations. Listening must leave the playtest branch unchanged. See [reading the report](../../authoring/PLAYTEST.md#read-the-playtest-history).

## Sound effects and account ownership

Let the author supply music and sound effects in one `effects` list. Allow one repeating background (`ambience`) and one single-play `event` alongside speech. A group of locations can share the same loop. Choose the same file on arrival to continue without restarting, a different file to switch, or omit the choice on entering another location to stop. Omission in the same place continues the loop. An explicit null clears it. Let the GM choose from the approved collection when it fits the module. Muting one channel leaves the other playing. Changing a level preserves playback position. Leave essential evidence in the story. Keep speech intelligible by gently reducing the mix while speech plays and restoring the levels afterwards. Preserve the playhead even on devices with fixed media volume. Playing a sound costs no turn or provider credits.

Only the current accepted state can authorize a sound. Undo restores the appropriate ambience. A retry, reload or Undo never repeats an event. Include selections and playback in private playtest history. Keep availability, file paths and descriptions of other sounds private. A missing or invalid GM choice must never reject a valid move.

Use one private ElevenLabs key per environment. The author's key covers local speech, voice management and optional effects preparation. Take a Lantern uses its own separately budgeted production key in the Turn Zero vault. Supply both under the same environment variable in their respective environments. Never copy one credential into the other environment. See [06L](../build-plans/06l-thinking-effects/PLAN.md).

## Longer stories and harder tests

The following are tests for later steps, not features of the rehearsal. Treat implementation examples as options. Test whether a notebook and judgment suffice before prescribing a tool. For a constraint a product must guarantee, enforce it outside the model.

### Characters with lives of their own

Fixed characters stay put. Independent characters can pursue a destination while the player acts elsewhere. Companions can follow, wait, decline and rejoin. Advance them on the same game clock. A blocked route delays a courier. An innkeeper who received a letter can discuss it while an absent guard remains unaware. Leave a way to locate essential characters.

**Persuasion.** Richard, a skeptical venture capitalist, wants an investment that could return his entire fund and the respect of his peers. He fears public embarrassment and secretly ran a failed robotics business. A personal connection may win his attention. He still requires paying customers and a credible team. The engine checks available evidence, such as a paid pilot. The Game Master judges how well the pitch addresses his concerns. A useful refusal sounds like “A thousand people signed up. How many paid?” Repeating a pitch without new evidence should not randomly reverse a decision.

**A statement is not proof.** Distinguish what happened, what a character witnessed, what they claim, what they believe when it matters and what the player can prove. A character can lie while the narrator remains honest. “I give him the coin I found earlier” is an attempted transfer. If the player left the coin at the mill, no money changes hands. Mention its last known location only if the player knows it.

### A failure worth remembering

> A very large dragon is asleep.
>
> **› I take off my trousers and put them over the dragon's head.**
>
> Your trousers cover approximately six percent of the dragon's left nostril.
>
> The dragon sneezes.
>
> You are now on the opposite side of the cavern, without trousers. The dragon is awake.

In a Thinking scene where the landing is reachable, the trousers now lie by the dragon, the player's position has changed, and a companion who saw it may bring it up later. If the far side is a protected objective, land the player in a heap on the same bank instead. The joke must respect the map. Let the player live with the consequences, undo the command or restore a safe autosave. After restoration, the companion has no memory of the incident.

### Properties and consequences

The magic bag has no weight or slot limit. Reach, access, ownership and portability still matter. A locked glass case lets you see the map inside without taking it. A glance shows a rolled map, examination reveals scorched folds, and holding it to a light reveals a secret route. Dropping the map need not erase knowledge. Track independent properties such as open, locked and broken. Define impossible combinations where needed.

**A rope.** “Thirty feet of flexible, flammable hemp rope, strong enough to hold two adults, frayed at one end.” The player might climb, tie up a guard, set a tripwire, make a sling or burn a distraction. In Thinking the author need not enumerate every use.

- **“Cut it into three pieces.”** If lengths matter, ask before cutting. With the right tool and confirmation of equal lengths, replace the coil with three ten-foot pieces. Only one has the original frayed end.
- **“I unravel the rope and weave a fishing net.”** In Classic, this needs an authored rule. In Thinking from Step 5, the Game Master can judge whether the available material, skill and time make sense. On success, remove the rope from play and add one net in a single checked change. A failed update leaves the rope intact. Retrying cannot create two nets. Undo restores the rope and removes the net. The engine needs no knowledge of weaving.
- Substitution is only for an actual change of identity. A rope tied to the basket is still the same rope. Record where it is attached so it cannot simultaneously be used at the inn. A borrowed rope cannot shed the debt by becoming a net.

**A door.** The author might require a particular key or allow anything strong and thin enough to wedge an unlocked door. In the latter case even Classic can accept the following plan.

> **› Would my boot fit under the door?**
>
> The toe is too thick. The heel has a thin, sloping lip that might just fit.
>
> **› Hold it open with the heel of my left boot, then slip through.**
>
> The heel catches. You limp through in one stocking foot.
>
> **The Belfry**
>
> A red cord hangs from the silent bell. Through the open doorway to the south, you can still see your boot.
>
> **› Take it.**
>
> Do you mean the cord or the boot?

The wedged boot is no longer worn or in the bag. Retrieving it lets the door swing shut on both sides. Undo restores the boot, door, panel and memories together.

### Independent object state

Record facts separately when they can change separately. Derive a fact from an existing record whenever possible. The names below illustrate the behavior. An author can describe it in ordinary English.

**Flashlight.** Inserting a battery makes power available. The switch is a separate choice. In this example the switch will not engage without a battery.

| Player action | Battery inserted | Switch | What the player observes |
| --- | --- | --- | --- |
| Try the empty flashlight | No | Off | The switch springs back. The room stays dark. |
| Insert the battery | Yes | Off | “The battery clicks into place.” It is inside the flashlight and no longer loose in the bag. |
| Turn on the flashlight | Yes | On | The beam reveals a latch. |
| Turn it off | Yes | Off | The latch disappears into darkness. The battery stays in place. |

Derive `batteryInserted` from the battery's location. Store `onOff` on the flashlight. Derive light from both. Inserting the same battery twice cannot power two devices. Test save, restore and undo between insertion and switching on. The player can remember the latch in darkness.

**Sword and chest.** “I slip my sword under the lid and pry it open.” The Game Master considers the blade, the gap, the chest and the world's rules. If the lid yields cleanly, the only required effect is to open it. The chest keeps its identity and contents. A sword is still a sword. No special sword-prying operation is needed.

**What if the author supplied only open and closed?** Suppose the chest starts closed and the player says, “I smash the lid with the pommel.” There is no damage field in the adventure file.

- **Classic.** If no authored rule allows smashing, the attempt fails and the chest remains closed. If the author allows any sufficient force to open it, that rule can succeed without creating permanent damage.
- **Thinking, from Step 4.** If the wood, force and adventure boundaries make it credible, the Game Master may propose a **new fact for this chest in this run**. For example, “The lid has split down the middle.” It can propose opening the chest and preventing the lid from closing until repaired. The fact and its permitted effects must persist together. The author's file and other games stay unchanged.

> **› I smash the lid with the pommel.**
>
> The oak splits along an old seam. Half the lid hangs by one hinge. You can reach inside.
>
> **› I close it to hide what I've done.**
>
> The two halves won't meet. From across the room it looks, at best, recently attacked.

The second answer is the test. A save could represent the result in three parts.

| What the game remembers | Value for this chest |
| --- | --- |
| Existing lid position | Open |
| New condition in this playthrough | Split lid |
| Effect of that condition | Prevent closing this lid while it is split |

The position still has only two possible values. The restriction survives a reload or a change of model. Undoing the smash restores the original lid and removes the restriction. In another ruling, a latch might snap while the lid stays closed. The player could later lower the lid without being able to fasten it. Record only what actually happened.

### Persistent facts in Thinking play

The player can break a latch the author did not expect to break. Record that change in this playthrough. A future implementation could use the following division of labor if the story needs guarantees.

| What needs to persist | Example | Responsibility |
| --- | --- | --- |
| Ordinary state | The lid is closed. | The engine owns the position and checks changes. |
| A new fact with meaning in the story | The latch is splintered. | The engine records it against this chest and supplies it when relevant. The Game Master reasons about what it means, even if there is no “fasten” operation. |
| A consequence that must happen reliably | The lid cannot close while split, or loose contents spill on a steep ascent. | Use a supported restriction or authored check and apply its effects in code. |

Record which entity the fact concerns, when it was established and what supersedes it. Include it in relevant briefings even after a long detour, summarization or reload. Supply only information the acting character can use. A credible repair can replace the damage fact and remove its linked restriction. Undo restores both. A new description alone cannot repair anything. A player claiming “I fixed that earlier” cannot change the record.

Keep facts short and scoped. The Game Master can judge a repair, a replacement latch, a rope binding or a use for the broken metal. If the player takes the latch away as a makeshift tool, it needs an actual location and identity. Use the checked item changes available from Step 5 before treating it as a possession. Never let an invented fact override a protected requirement, introduce executable rules or leave an essential item permanently unreachable without recovery.

If the engine can represent opening but cannot honor lasting damage, distinguish the player's goal. For “pry it open,” a clean opening may be enough. For “destroy it so nobody can use it,” offer the narrower option and ask before acting. Preserve the original state until the player agrees. Follow the [unsupported outcome rule](#when-does-a-detail-become-a-fact) when no equivalent exists.

### The chest on the hill

An author describes the danger in plain English.

> On the steep path above the ravine, a chest that isn't secured will fall open. Its contents will tumble down the ravine and be lost.

Give the Game Master this reminder when the player approaches the slope. During authoring, also capture the trigger, the condition and the consequence in the adventure. Have the assistant ask whether the **goal** is keeping the lid secure or whether the **specific original latch** is essential to the puzzle. In this example any adequate fastening works. A reminder is enough for atmosphere. The engine must notice a hazard that can cost the player an item.

**What if the author asks only “Is the chest locked?”** A rope can secure an unlocked chest. It cannot make the answer yes. During authoring ask, “Would a rope that keeps the contents from spilling count, or must the lock be engaged?” An explicit lock requirement stays binding in both modes. Do not invent a lock on a chest that has none. An authoring check should flag an unreachable condition.

> **› I close the chest and fasten the latch.**
>
> The lid closes. The splintered latch slips free as soon as you let go.
>
> **› I lash the chest shut with my rope.**
>
> Two turns around the chest and a tight knot hold the lid against the rim. The broken latch hangs loose.
>
> **› Up the hill.**
>
> Halfway up, the chest tips sideways. The rope draws tight. Nothing falls out.

1. **Judge the method.** The Game Master sees the damage, the lid position, the available rope and the need to hold the lid shut under a jolt. In Thinking it can accept a sound binding without a recipe for rope. In Classic an authored rule allowing any adequate fastening is enough. A puzzle that explicitly requires the original working latch stays strict in either mode.
2. **Record what holds it shut.** Check that the chest is closed and the player really has suitable rope. On success attach that rope to the chest and record that the binding holds the lid shut. The rope is unavailable elsewhere. For example, the saved relationship says “Rope 7 binds the lid of chest 3 shut.” A rope tied to the carrying handle would have a different purpose. The latch remains broken and the chest remains unlocked. Derive whether the chest is secured from a currently effective fastening. Cutting or removing the rope ends its protection. A stale “secured” flag must never survive the loss of the only fastening.
3. **Check every ascent.** When resolving travel up the hazardous path, check each chest taken along, including one in the magic bag. This works for “go north,” “climb the hill” and any other way of taking that route. A chest left behind is unaffected. Warn the player before the first irreversible risk and stop for a decision. A warning, looking at the hill or reloading there never spills anything.
4. **Resolve the consequence.** On a committed ascent with an unsecured chest, open it and mark its actual contents as lost down the ravine, even if the player never mentions the chest. Commit movement, opening and loss together. Keep unrelated possessions intact. Give the Game Master the verified result to narrate. Protect a safe checkpoint if loss can make the goal unreachable.

**Regression test.** Start from the same closed chest with a broken latch. Climb with it unsecured, with the rope attached and after untying the rope. Only the bound chest keeps its contents. A retry cannot spill twice. Save and resume between binding and climbing, undo the ascent, then undo the binding. Check the lid, latch, rope, contents and player location. Also test an intact fastened latch. In a separate version with a strict lock requirement, the bound chest passes the test for secure closure and fails the test for a lock. Confirm the author can change the required condition using the adventure file alone.

### Open design problem · When the author accidentally specifies the method

**The authoring assistant might never ask.** A creator writes “if the chest isn't locked, spill its contents” while thinking only about gravity. The player lashes the lid securely. The authored test says the chest should spill. The established facts say the lid cannot fly open. An equally plausible adventure has a magical seal that genuinely requires the lock. The engine cannot determine which story the creator intended from that one condition.

**Required behavior while the intent is unresolved.** Preserve the distinction between locked and secured. Do not silently waive a requirement, invent a magical explanation, claim the rope failed or destroy the contents without warning. If a conflict could cause an irreversible loss, pause before committing the ascent. Tell the player what is known in plain language, for example “The rope holds the lid shut, but this crossing checks for a lock. I can't promise the contents will be safe.” Let the player reconsider without spending a turn. Preserve the binding, contents and a safe way back. Never reveal a secret solution to justify a refusal.

**Decision for Step 4.** Test how to recognize and resolve this conflict during play when a file contains only the literal check. Consider how to distinguish a protected method from a likely example of a broader goal, what the Game Master may infer, and when it must admit uncertainty. Until a reviewed policy exists, keep the literal requirement and offer a safe retreat. Before private imports in Step 7, give creators a reproducible warning with the conflicting condition and a way to clarify it. Do not depend on the assistant catching every mismatch.

**Acceptance test.** Bypass the authoring conversation entirely. Run the same broken-latch and rope sequence with three files. One explicitly requires secure closure, one explicitly requires an engaged lock, and one checks “locked” without explaining why. The first must allow the rope. The second must preserve the lock requirement. For the third, demonstrate the uncertainty handling above, including save, resume and trying the ascent again. Record the ruling and rationale in the Step 4 results. Test that a player cannot manufacture ambiguity to bypass a protected puzzle.

### When does a detail become a fact?

| Kind | Example | How to handle it |
| --- | --- | --- |
| Atmosphere | “There’s a hint of lavender in the air.” | Keep it in the prose or narrative memory. If the scent is a clue, treat it as a fact instead. |
| A fact the player can rely on | “Your heel has a thin, sloping lip.” | In Classic, ground this in authored properties. In Thinking from Step 4, check and retain a new detail before presenting it. The same heel must still fit after a detour and reload under unchanged conditions. |
| A consequence | “Your boot holds the door open.” | Verify the attempt and save the boot's position and door state together. Only then report success. |

A question can reveal a property without moving anything or spending time. Distinguish a tentative suggestion from a firm ruling. If the Game Master commits to a useful detail, offer, refusal or promise, record its scope and conditions before the player hears it. It remains true until something in play changes it or the player restores an earlier state.

**When a sound plan exceeds the engine's capabilities**, first look for an equivalent outcome using supported changes. If there is none, explain the limitation, leave state and resources untouched and flag it for playtesting. Never make up an obstacle, spend the player's item or report a success the game cannot remember.

**A signal across a courtyard.** The player angles a polished tray to signal a lookout. Classic can accept it under an authored “any visible signal” rule, but a radio-only rule still requires a radio. Thinking can judge the sunshine, angle and sight line. Neither can waive a required distress code. On success the tray remains where it was placed and the lookout remembers the signal. Never invent a cloud just to defeat the idea.

### Side quests

Classic uses [optional objectives](classic.md). The following focus rules apply to Thinking play in Step 6.

A passing comment or an unaccepted offer leaves the main objective active. On acceptance or clear pursuit of an optional goal, announce the switch once in the transcript and show the current focus in words on desktop, mobile and screen readers.

> **Side quest · Active** — The Missing Spoon
>
> Find out where the goose took the innkeeper's spoon.
>
> **Main quest** — Rescue Lady Nell
>
> Find the entrance to the dragon's lair.

In Thinking play, asking about an unmentioned scar might prompt the innkeeper to blame a one-eyed goose and offer a medal for a missing spoon. Before promising that story, establish a reachable spoon, an observable clue, a completion condition and an allowed reward in this playthrough. Extend it in response to interest without displacing the main story. A souvenir key cannot satisfy a protected lock, treasure quota or required trade, even if renamed or reshaped. “I follow the suspicious-looking goose” can be ordinary travel in either mode if the goose is visible. Only activate a quest when the player is clearly pursuing one. Classic displays authored objectives without guessing interest.

Label only the currently active lead. Announce pauses, resumptions and endings. **BACK TO MAIN QUEST** or a clear move toward the main objective pauses the detour in the journal. A focus switch alone costs no time and never teleports the player. Allow declining, abandoning or resuming leads. Show only the next known step. If the ending closes unfinished quests, keep a checkpoint from before it.

### Remembering a long story

| Record | Purpose | Example |
| --- | --- | --- |
| Current state | Decide what is possible now. | The dragon is awake. The trousers are on the ground. |
| Established fact | Keep a detail until a defined change supersedes it. | The player is seated on the waiting-room bench. |
| Event history | Record what happened, where, when, with whom and who witnessed it. | On turn 14 the dragon sneezed, the player landed beside Pip and he saw the whole thing. |
| Narrative memory | Help the model sustain character and tone. | Pip is waiting for a tactful moment to recommend a belt. |

Keep the last few relevant exchanges and a compact summary for tone. Important commitments remain structured even if a side story lasts hundreds of turns. These aids can begin as filtered reads of existing data. Add complexity only when playtests reveal a need.

**Step 6 stress test.** Run a scripted 200-turn story. Make a promise in private, pay a debt, collect a one-time reward, restore to before payment and choose a different future. Verify the absent witness stayed unaware, the correct obligations remain, the reward follows the active history and summary text cannot recreate an undone event. Compare early and late briefing sizes to check that context stays bounded.
