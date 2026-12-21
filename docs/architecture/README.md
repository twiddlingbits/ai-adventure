# How AI Adventure works

The two modes share a player experience and a standard for how time passes. They differ in who decides what happens. Read the [execution lifecycle](execution-lifecycle.md) first when changing gameplay. Changes to that specification require explicit human approval.

| Question | [Classic](classic.md) | [Thinking](thinking.md) |
| --- | --- | --- |
| What does the author supply? | [JSON rules](../../adventures/classic/) | [A complete prose module](../../adventures/thinking/test/) |
| Who resolves a move? | [The engine](../../engine/classic/) checks actions requested through tools. | [The Game Master](../../backend/thinking/game-master.md) judges the player's plan and proposes notebook edits. |
| What can code verify? | Conditions, effects, state and endings | [Edit validity and session consistency](../../engine/thinking/), with fictional consequences judged in playtests |
| How do I run it? | [Classic commands](../../scripts/classic/) | [Thinking commands](../../scripts/thinking/) |

## Where code belongs

Use the same mode name inside each area. Keep engines independent of providers, web clients and individual stories. Keep private stories, model access, state and receipts behind the backend. Browser code receives only player-visible information. Shared provider and cost code belongs in [backend/shared](../../backend/shared/) and presentation assets in [web/shared](../../web/shared/).

The [mode comparison](../../scripts/shared/compare-modes.mjs) is a test client of both systems. Neither mode needs the other to run. Classic has a hosted build. Thinking is local only. The [packaging tests](../../tests/shared/packaging.test.mjs) check this boundary. See the [layout decision](../decisions/042-repository-layout.md) and [development workflow](../development.md).
