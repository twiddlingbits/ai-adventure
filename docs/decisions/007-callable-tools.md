# 007 · Let the Game Master choose the next action through callable tools

**Accepted direction for Step 3C.1.** Extends [002](002-action-results.md), [003](003-shared-rules.md) and [004](004-playthrough.md). Replaces only the open transport choice in [006](006-language.md). [009](009-live-tools.md) supersedes the temporary comparison and default activation rules. [039](039-thinking-experiment.md) supersedes the expectation of checked effects for the private Thinking trial.

## Context

The current Game Master proposes an entire order from the starting scene. The engine already resolves steps in sequence, but the initial vocabulary can exclude a later target. In the starter, “slide the bolt and go south” can open the gate and then report no visible exit. Supplying every hidden exit up front spoils discovery. Adding rules for individual English constructions would give us two interpreters again.

## Decision

[008](008-implied-pickup.md) supersedes the separate permission requirement for an implied pickup below.

Use a bounded native tool conversation for live free-form play. Gemini interprets the whole request and chooses one meaningful action at a time. After each result it may continue the player's order, ask for clarification or write the reply. Code validates and executes operations and enforces stops. A single action can have several arguments or effects. Two short cries and one long cry form one performance. Taking a boulder and throwing it are two actions. The model's ability to make that distinction is an evaluation target.

Start with a general typed action tool. Generate its public vocabulary from the current scene and validated adventure data. Names and meanings help identify likely verbs and targets. A blocked action can still be attempted. Refresh after each result. Return visible evidence, changes, permitted next choices and a stop signal. Keep private conditions, unearned knowledge and arbitrary writes out of the interface. A game defines interactions using shared mechanics. It cannot install a model tool or provider permission.

- **Drink potion.** Allow a factual answer from a complete current inventory, a read-only inquiry or a checked attempt when missing possession guarantees a free refusal. Tell Gemini what the evidence covers. Unknown is different from absent. Only the engine can resolve a consequential attempt. Evaluate equivalent outcomes without demanding one particular call sequence.
- **Feed the dog.** One ruling uses the chosen meat and establishes friendliness together. Gemini describes the wagging tail. An ambiguous costly choice needs a question.
- **Lift and throw.** A weak player gets the observable obstacle. Never prescribe or drink a hidden strength potion. If the explicit pickup succeeds and the throw fails, the player keeps the rock. For “throw the boulder” alone, permit an inseparable lift only under the [implied handling rule](../../GAME_REQUIREMENTS.md#commands-and-time). Otherwise require a separate choice. No automatic chain of prerequisite actions.
- **Open and travel.** After opening a gate, present the newly visible south route. Use it only if requested. No “open and go” tool, hidden map or engine grammar is needed.

Keep orchestration and model-specific calls outside the portable rule implementation. Use the same resolver, visibility, interruption, history and recovery behavior offline. Keep exact shortcuts. Native calls add no authority to Classic. Later Adaptive discretion still operates through checked effects.

## Alternatives and consequences

A sequence of structured JSON proposals with refreshed context could also work. Native tools express the call and result directly and let the same Game Master respond to new evidence. They cost additional round trips and create risks of unsolicited actions, repeated costs and provider dependence. Compare with the existing proposal path before changing defaults. Keep it available for controlled rollback during evaluation. No automatic mid-turn provider change.

The included Turn Zero allowance refused a custom function declaration during a local probe. Scope the first direct Gemini connection to private local testing with separate credentials and spend controls. This decision changes neither hosting nor the public protocol.

## Verification

Replay the same scenarios with recorded calls, the proposal baseline and live tools. Check state and prose separately. Verify discovery without spoilers, ambiguous requests, unnecessary initiative, repeated verbs, warning stops, partial results, one receipt and one undo. Review latency, cost and author effort before promotion. See the [requirements](../../GAME_REQUIREMENTS.md#a4-a-small-dependable-harness).
