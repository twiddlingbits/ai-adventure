# 3E.10 · Automatic property changes

Follow [the requirements](../../../GAME_REQUIREMENTS.md#3e10-automatic-property-changes) and [decision 025](../../decisions/025-automatic-properties.md). Review before coding. Preserve a baseline. Hard cut to format 13 across the catalog, test games and starter. No saved-game migration, deployment or paid model runs.

## 1. One quantity, one owner

Remove object supply, state.supplies, refill and special on/spent conventions. Keep Boolean and integer declarations. Extend integer records to {initial, min?, max?, threshold?, label?}. Safe nonnegative values, default min 0, max greater than min. Require a declared max for a label (a public gauge) or fixed increase. Do not expose unlabeled properties by default. Validate set and threshold bounds. Allow "max" in a comparison when declared. Keep exact tests and first-match onSuccess. Preserve unbounded counted increments and overflow refusal. A counted increment beyond an explicit max fails without mutation.

## 2. Effects

Keep set target-local. A single increment without amount remains counted. A fixed increment needs a positive amount or "max" to fill. A decrement defaults to one and accepts a positive amount. Fixed changes clamp to bounds. Allow fixed arithmetic in a group alongside set and consume. Resolve property names relative to the target or by owner.property. Reject duplicate normalized writes. Reject a group if its fixed arithmetic cannot change an already full or empty amount. Use a specific blocker for story text. Do not expose count on fixed effects or observed totals for automatic or shared writers. Preserve separate actions for deliberate steps.

The lamp declares fuel {initial:16,max:16,label:"fuel"} and on:false. The drum targets reservoir and increments lamp.fuel by "max". The flask targets flask, adds six and sets spent:true together. Author reach, possession, spent and full checks. Require the named target in the call. Delete the refill-only exception for a second target. Reject hidden references without exposing a concealed object.

## 3. A single automatic pass

Objects may declare nonempty onStep and onChange lists. An onStep rule has optional if conditions, optional nonempty locations and one local effect (fixed increment or decrement). Only one step writer per property. Test if against the pre-action state. For locations check both arrival and the object's post-action place. Stored and lost objects do not tick. Without locations tick in any place. Keep previous costs and the separate-pickup guard for active steps. Apply all adjustments to post-effect numbers without order dependence.

An onChange rule requires at least one local integer or Boolean transition, such as {"if":{"lamp.fuel":{"becomes":0}},"effect":{"type":"set","property":"on","value":false},"text":"The wick goes out.","interrupt":true}. At least text or one fixed local Boolean set, interrupt only with text. Require distinct triggers. Reject competing writers to a Boolean unless conflicting exact values make the rules mutually exclusive. React only to a net change since step start. No recursion. Remote changes still occur, messages and interruptions require local reach. Advisories default to noninterrupting. Preserve visibility loss, arrival, cost and ending semantics, atomic draft, undo, replay and retry. Preserve the cave’s messages. An empty lamp need not interrupt when another light still shines.

## 4. Evidence

Exercise a fuel lamp, scanner and two unrelated mechanics (defuse a bomb, bail a boat), including an automatic ending. Check warning delivery once, off/on timing, costly failures, free reads, refill before cost, cap, stored or remote clocks, fresh crossings, simultaneous changes, invalid paths, typed writes, hidden values, confirmation, replay and undo. Recheck author references and documentation examples, including the public gauge. Compare pre- and post-change play and explain differences. Run npm run check, npm test and npm run docs:build. Request independent code review before integration. Preserve RESULTS.md with the local implementation hash.

## Independent review before implementation

Approved with these clarifications. A fixed player adjustment at its bound refuses the whole action. A timed adjustment at its bound silently does nothing. Check all reaction messages against the same post-arithmetic snapshot before any automatic Boolean writes. Reverse the object order to verify simultaneous expiry. Preserve meaningful failed steps, including undo and endings. Defusing on the final tick leaves zero time but an unarmed bomb. Gate the losing ending on both facts and avoid an unconditional explosion message. Removing the special refill target exception leaves ordinary target omission rules unchanged.

Use the existing action visibility and remote rules. A local effect on a different object's integer does not by itself confer reach or reveal a hidden object. Author the required reach blocker. Reactions may override a direct switch write. Refuse a fixed adjustment already at its bound before spending any grouped item. Compare the final number after any cost, including when a gain and a tick cancel out.

Reviewed clarification during implementation. Boolean changes use the same snapshot and strict typing as numbers. Reject a reaction writing its own trigger. A change to a Boolean by a reaction never runs a second reaction or a delayed callback. Test a gate opening twice with a close between, with its alarm flag also watched. Baseline play showed that the cave’s empty message was advisory while another light was present. Preserve that behavior.

## Reviewed refinement · changes and simultaneous conditions

Use the ordinary all-of list. An explicit `{"bomb.ticks":{"becomes":0}}` tests a change. A plain `{"bomb.armed":true}` tests the current state. Require at least one local transition in each onChange rule. Multiple transitions must all happen in the same step. Validate exact typed operands and forbid writes back to any triggering property. On success a verb may also test a transition it writes, against the settled state. Test simultaneous disarming, later arming at zero, a Boolean changing twice across separate actions, competing writers and non-recursion. Independent plan review approved this refinement before implementation.
