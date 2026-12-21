# AI Adventure

**Build a world worth exploring and let players try their own ideas.** Keep puzzles fair, discoveries earned and consequences consistent. Give authors control of what matters to their story.

The [requirements](docs/requirements/README.md) are organized by intent. Start with [shared goals](docs/requirements/shared.md), then read [Classic](docs/requirements/classic.md) for rule-driven adventures or [Thinking](docs/requirements/thinking.md) for prose adventures. See [authoring](docs/requirements/authoring.md) for creation and testing.

## Playable build steps

[Roadmap](docs/requirements/roadmap.md) · [Build plans and evidence](docs/build-plans/) · [Decision records](docs/decisions/) · [Execution lifecycle](docs/architecture/execution-lifecycle.md)

Classic is playable locally. The owner still decides acceptance. Thinking is playable locally in the browser and terminal. Neither is a public release.

<details>
<summary>Cross-references from earlier plans</summary>

<a id="2a1-game-master-refinement"></a>[2a1 game master refinement](docs/build-plans/02a1-game-master/PLAN.md)<br>
<a id="2b-short-cave"></a>[2b short cave](docs/build-plans/02b-short-cave/PLAN.md)<br>
<a id="3c1-a-tool-using-game-master"></a>[3c1 a tool using game master](docs/build-plans/03c1-callable-tools/PLAN.md)<br>
<a id="3e-engine-and-adventure-format-simplification"></a>[3e engine and adventure format simplification](docs/build-plans/03e-engine-and-adventure-format/PLAN.md)<br>
<a id="3e1-classic-readiness"></a>[3e1 classic readiness](docs/build-plans/03e1-classic-readiness/PLAN.md)<br>
<a id="3e10-automatic-property-changes"></a>[3e10 automatic property changes](docs/build-plans/03e10-automatic-properties/PLAN.md)<br>
<a id="3e11-action-parameters"></a>[3e11 action parameters](docs/build-plans/03e11-action-parameters/PLAN.md)<br>
<a id="3e12-objectives"></a>[3e12 objectives](docs/build-plans/03e12-objectives/PLAN.md)<br>
<a id="3e13-player-properties-and-sublocations"></a>[3e13 player properties and sublocations](docs/build-plans/03e13-player-and-position/PLAN.md)<br>
<a id="3e14-movement-and-consequences"></a>[3e14 movement and consequences](docs/build-plans/03e14-movement-and-consequences/PLAN.md)<br>
<a id="3e15a-one-tick-per-action"></a>[3e15a one tick per action](docs/build-plans/03e15a-step-timing/PLAN.md)<br>
<a id="3e16-game-execution-lifecycle"></a>[3e16 game execution lifecycle](docs/build-plans/03e16-lifecycle/PLAN.md)<br>
<a id="3e17-location-properties-and-global-timing"></a>[3e17 location properties and global timing](docs/build-plans/03e17-global-timing/PLAN.md)<br>
<a id="3e18-classic-architecture-review"></a>[3e18 classic architecture review](docs/build-plans/03e18-architecture-review/PLAN.md)<br>
<a id="3e18a-shared-verbs-and-author-tests"></a>[3e18a shared verbs and author tests](docs/build-plans/03e18a-shared-verbs/PLAN.md)<br>
<a id="3e18b-object-references-and-transfers"></a>[3e18b object references and transfers](docs/build-plans/03e18b-object-transfers/PLAN.md)<br>
<a id="3e19-ai-generated-contextual-hints"></a>[3e19 ai generated contextual hints](docs/build-plans/03e19-contextual-hints/PLAN.md)<br>
<a id="3e2-classic-simplification-and-authoring-readiness"></a>[3e2 classic simplification and authoring readiness](docs/build-plans/03e2-classic-simplification/PLAN.md)<br>
<a id="3e20-simplify-classic-language-and-authoring"></a>[3e20 simplify classic language and authoring](docs/build-plans/03e20-classic-language/PLAN.md)<br>
<a id="3e21-portable-containers"></a>[3e21 portable containers](docs/build-plans/03e21-portable-containers/PLAN.md)<br>
<a id="3e22-classic-acceptance"></a>[3e22 classic acceptance](docs/build-plans/03e22-classic-acceptance/PLAN.md)<br>
<a id="3e3-revise-a-puzzle-without-breaking-its-story"></a>[3e3 revise a puzzle without breaking its story](docs/build-plans/03e3-authoring/PLAN.md)<br>
<a id="3e4-name-object-properties"></a>[3e4 name object properties](docs/build-plans/03e4-named-properties/PLAN.md)<br>
<a id="3e5-define-endings-together"></a>[3e5 define endings together](docs/build-plans/03e5-endings/PLAN.md)<br>
<a id="3e7-containers-and-atomic-effects"></a>[3e7 containers and atomic effects](docs/build-plans/03e7-containers/PLAN.md)<br>
<a id="3e8-conditional-action-results"></a>[3e8 conditional action results](docs/build-plans/03e8-conditional-results/PLAN.md)<br>
<a id="3e9-integer-properties-and-comparisons"></a>[3e9 integer properties and comparisons](docs/build-plans/03e9-integer-properties/PLAN.md)<br>
<a id="a2-a-fresh-english-briefing"></a>[a2 a fresh english briefing](docs/architecture/README.md)<br>
<a id="a4-a-small-dependable-harness"></a>[a4 a small dependable harness](docs/architecture/README.md)<br>
<a id="a6-testing-the-game-master"></a>[a6 testing the game master](docs/requirements/shared.md#how-we-test-the-game-master)<br>
<a id="appendix-a-helping-the-game-master"></a>[appendix a helping the game master](docs/architecture/README.md)<br>
<a id="appendix-b-adventure-extensions"></a>[appendix b adventure extensions](docs/requirements/authoring.md#adventure-extensions)<br>
<a id="authoring-tests"></a>[authoring tests](docs/requirements/authoring.md#authoring-tests)<br>
<a id="commands-and-time"></a>[commands and time](docs/requirements/classic.md#commands-and-time)<br>
<a id="how-an-authoring-assistant-tests-a-draft"></a>[how an authoring assistant tests a draft](docs/requirements/authoring.md#how-an-authoring-assistant-tests-a-draft)<br>
<a id="independent-object-state"></a>[independent object state](docs/requirements/classic.md#independent-object-state)<br>
<a id="open-design-problem--when-the-author-accidentally-specifies-the-method"></a>[open design problem  when the author accidentally specifies the method](docs/requirements/thinking.md#open-design-problem--when-the-author-accidentally-specifies-the-method)<br>
<a id="side-quests"></a>[side quests](docs/requirements/thinking.md#side-quests)<br>
<a id="step-1-the-last-tram"></a>[step 1 the last tram](docs/build-plans/01-the-last-tram/PLAN.md)<br>
<a id="step-2-short-cave"></a>[step 2 short cave](docs/build-plans/02-short-cave/PLAN.md)<br>
<a id="step-3-the-hollow-that-answers"></a>[step 3 the hollow that answers](docs/build-plans/03c-expedition/PLAN.md)<br>
<a id="what-an-adventure-describes"></a>[what an adventure describes](docs/requirements/authoring.md#what-an-adventure-describes)<br>
<a id="where-can-an-object-go"></a>[where can an object go](docs/requirements/classic.md#where-can-an-object-go)

</details>
