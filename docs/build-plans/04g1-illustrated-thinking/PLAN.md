# 04G.1 · Illustrated Thinking in play

**Can a player use the pictures to follow a whole adventure and trust what they see?** Run *Telling the Bees* locally in both Journal and Storybook. [Decision](../../decisions/045-illustrated-thinking.md) · [Requirements](../../requirements/thinking.md#step-04g1--illustrated-thinking) · [Study](../04g-thinking-illustrations/NOTES.md)

## A. Author the pictures

Keep the Markdown module and the terminal path intact. The server explicitly selects a private sibling directory with `images.json` and prepared WebP files. Validate the author’s theme, public opening, allowed roles, unique flat filenames, text bounds, file availability and references at startup. Include art and manifest changes in story compatibility. The filename is the sole key. A separate public alternative describes visible evidence. A private description tells the model what is depicted and when to use it.

Use the original kitchen, a bee yard and an orchard. Keep moving items, secret passages and variable states out of the permanent illustrations. Show the iron key, smoker, almanac and the catching basket as changing objects. Test the loaded basket, swarm, hives, balm and gate. Check Tam’s entry word for word. Write practical picture guidance for both Thinking styles.

## B. Extend a turn

Supply the catalog of `{file,kind,description}` with the fixed module. Kinds are `location`, `object` and `handout`. Keep player information beyond the cache breakpoint. For illustrated adventures only, extend a full scene with `image` and `visibleObjects` and use `{name,image}` entries in both visible objects and inventory. A missing illustration can use `null`. The other fields keep their meaning. Use `scene:null` when nothing changed. A separate response field `handout` holds one filename or null, so a discovery can stand alone. The authored opening needs no call.

Validate each reference and role, privately requesting one correction of an invalid proposal within the current move. Commit the reply, notebook, outcome, scene and handout together. Keep the old envelope on text-only runs. Do not add an image tool, parse commands or change turn timing.

## C. Serve only what was selected

Use the active game’s session, story version, current scene and retained history for retrieval. No directory route. Do not expose the catalog, private instructions, rejected drafts or unseen files through static assets, errors or captions. Check other browsers, wrong stories, guessed filenames, stale assets, replay, undo, failed moves, resuming after restart and a new game. A handout-only turn must be undoable. Verify a retry cannot grant access twice. Explicitly distinguish valid but premature model disclosure from rejected filenames.

## D. Share one interface

One responsive Thinking page, two author-selected themes. Reuse history, exits, current task, model switch, pending and recovery controls. Give the artwork enough space without hiding the latest reply or command. Keep portable things out of the fixed backdrop. Allow close inspection, alternative text and a free image retry, including keyboard and phone interaction. Keep a discovered page with its move. Leave room for a name without an image. No in-play graphics setting, generation during play, Classic changes, publication or deployment.

### Additional checks requested during implementation

Paint both permanent hives in the yard. Provide two views of the same orchard. Compare the branch before capture, after capture and on undo. Keep all illustration clicks free and consistent, including in the earlier study. Add the requested drag between the two object lists and explicit Take and Drop alternatives on the live page. Check success, refusal, retry, stale or unrelated drags, keyboard and touch. A gesture may request one move and must never bypass a ruling.

## E. Try to break the illusion

First run deterministic checks of the contract and server. Play both themes through the actual browser interface with a controlled responder and isolated storage. Check a move, a changed item, discovery, navigation, a loaded basket, undo, retry, reload and an ending. Include missing resources and an unrelated text game. Inspect both desktop and narrow views.

Then use metered local Thinking requests with synthetic commands. Check both themes with Bees. Look for early clues on an ordinary look, a missed handout on reading, repeated sightings after removal, container duplication and scene drift. Compare acknowledged changes with the notebook, player view and visible pictures. Try the other solution or an improvised action. Report errors as well as wins, costs, corrections and latency. Keep raw records private. Use the existing bounded meters and stop on unresolved charges. A second story is useful if it tests a distinct problem such as darkness.

### Independent review before implementation

The reviewer identified shared text fixtures, value comparisons, cookie scope and correction as risks. Keep `pairedStories()` unchanged for paired comparisons. Opt into art explicitly on the web. Test unchanged replacement by value, an image-only change, and two appearances of the same handout with only the last undone. Serve pictures beneath the existing cookie path with no storage by caches. Dismiss the viewer when the saved view changes. Check both model attempts and their size limits. Include a refusal followed by an order to read the book that must be skipped. A legitimate filename in an early disclosure still fails the model evaluation.

Use “In the room” and “You’re carrying” in the illustrated view. Teach the word inventory in help and explain how to ask what the player carries.

## F. Review and report

Obtain an independent plan review before implementation and an independent implementation check before integration. Run type checks, full offline replays, guide build and browser checks. Record evidence, unresolved problems and a recommendation. Preserve the local prototype and both text-only play paths. Leave the current previews and saves alone.
