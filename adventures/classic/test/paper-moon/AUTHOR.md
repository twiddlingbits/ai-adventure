# Paper Moon

## Acceptance criteria written before play

A backstage hand has two ways to put a moon over a stage full of mice. Players should infer the shape and timing from visible machinery and a stagehand's note. The note is evidence, never a lock.

- Win by pasting, drying and raising the paper moon, or by projecting a circle of light without touching the paper.
- Paste needs two further actions to dry. Raising it wet pulls it apart and stops the order. Undo restores wet paste. Pasting again can still win.
- A look leaves the note unread. Reading twice earns one discovery, reversible with one undo.
- Winding the tiny orchestra earns an optional encore. A player can finish with or without it.
- Refuse to open on a blank sky. Only a deliberate curtain cue after either solution ends play.
- Expect about four to eight minutes with exploration. This is a design target.

## First impressions

The starter gave me the outer structure, and the prose distinction between a step and a turn settled how to time the paste. Writing a physical consequence as a blocker took a second read. It needs a qualified property even when the failed action targets the prop itself. I planned separate assertions for the failed attempt and the skipped action.

## First playable draft, content version 1

All six offline cases passed with Node 24 and `--check-live`, 43 entries including controls. The paper and lantern routes took six and seven commands respectively. The paper route alone earned the encore. The two additional wins recovered from torn paper and let the seam dry while away. Blocked and discovery checks stayed unwon. Opening estimates passed for all 49 case states counting fresh starts.

The first load rejected a room reaction watching an object property. The diagnostic named the owning room, so I moved the counter to the wings. The failed lift resets that same counter. Assigning one on paste means two by the next prompt because the paste action itself spends a step. Clear at four gives the player two more actions. A trip east and a wait proved the offstage case.

I tried `expect.state.points` because the ending declares `points`. It reported a missing field. I used the winding property and distinct closing lines instead and checked completion in the final summaries. A detail tied to `known` let me verify discovery, repeat and undo without guessing the journal structure.

The first lamp solution played like operating a switch. The call sheet's word “circle” could do more work. Next trial will make the player choose a shape. The old solution should leave a sharp star on stage and keep the curtain closed. Players should be able to change the shape before or after focusing.

## Second draft, content version 2

I ran `node scripts/classic/try-adventure.mjs adventures/classic/test/paper-moon/adventure.json --references lantern.focused`. It found eight direct uses and the solution outline. The significant change was separating shape from focus. A one-way wheel now changes the mask from star to circle. A focused star remains a star on the walk back. A player can go back and change it without refocusing or cover the image with the paper moon.

The old alternative failed exactly at entry seven with `expect.state.won: expected true, got false`. Its first six actions now form the beginning of the star case. I added a turn to the main lantern route, updated its natural commands and added two cases. Of the original six cases only the alternative needed editing. Most of the revision effort went into making the same sky visible from both rooms, including when changing methods. I had to reread the clue alongside the rule myself. The note's wording is still right.

From the project root I ran this form for each case, substituting the filename.

```sh
node scripts/classic/try-adventure.mjs adventures/classic/test/paper-moon/adventure.json --case adventures/classic/test/paper-moon/tests/star.case.json --check-live
```

All eight passed, 64 entries and 72 opening estimates including starts.

| Case | Entries | Observed result |
| --- | ---: | --- |
| win | 6 | Dry seam, paper moon, encore ending |
| alternative | 8 | Circle then focus, ordinary ending |
| star | 11 | Focus first, refused curtain, return to fix the shape and win |
| switch | 9 | Focused star, switch to paper, win |
| blocked | 7 | Premature curtain skips winding, loose paper fails, shutter alone cannot win |
| away | 6 | Offstage drying then paper win |
| discovery | 7 | Exact clue, repeated inspection, one undo removes the recognition detail, reread |
| recovery | 10 | Wet lift stops winding, undo restores wet seam, second failed lift, repaste and win |

### What I would tell another writer

Start from what the player should see after returning to the scene. “The moon mark is empty” seemed safe until I opened the shutter without focusing. The blur, star, disc and paper each need a truthful description. A useful exercise for the guide would be a compact case pairing a visible detail with an undo check for a discovery. Another useful example would show exactly which parts of a scored ending can be checked in `expect.state`.

The call sheet gives both methods away fairly directly. The challenge is connecting the appearance of the paste or projected image to the next action. The narrator can play with the mice's reactions. A new player is needed to judge timing, clue fairness and whether the wheel invites a request to turn it back. Mechanics cases exercise explicit actions, and the estimates only assess opening size. I did not test live interpretation, hint wording, narration, browser display, or a human player's pace. The two routes in `tests/commands.json` are proposed inputs for a separate playtest.
