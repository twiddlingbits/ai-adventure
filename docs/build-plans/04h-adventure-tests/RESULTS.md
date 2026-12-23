# Adventure tests travel with the story

Each adventure now carries its own test data under `tests/`. Copying the source folder takes the examples and expected results along with it. The [authoring toolkit](../../../authoring/README.md#test-your-adventure) explains how to run them. Shared runners stay in the repository and never execute code from an adventure folder.

## Implementation

- `926fe29`, `7adeff6`, `68ef84b`, `a8609c9` document local setup, move Classic and Thinking examples into their source folders and add the Classic folder runner. The offline browser demo reads the same six turns as the Last Tram case. Free-form local play still needs a provider key.
- `8bb320a`, `0b9f356`, `4e5291f` clarify Thinking drag feedback and give won games one **Begin the story** button. Starting over requires confirmation before replacing the save.
- `b0a978a` adds visible room objects to the Classic scene and simplifies Journey Notes. The panel separates objects in the room from inventory using the existing visibility rules. The command field retains an accessible name. The execution lifecycle is unchanged.
- `2427c8e` removes the Privacy page and footer links. Analytics eligibility and cookie behavior are unchanged.

## Verification

- `npm run check` passed. All 897 tests passed, including packaging, save replacement, darkness, containers and both Cave editions.
- The offline runner passed 37 cases across 13 Classic adventures and three starter cases, a total of 583 turns. In a separate copy without an API key, Chrome completed the six-turn demo through **Victory** without contacting an external site. This checks recorded actions and engine behavior. It does not evaluate the model’s interpretation of English.
- Using simulated game sessions, the built browser client displayed both Cave editions and The Hollow That Answers at widths of 320, 390, 950 and 1320 pixels without horizontal overflow or browser errors. The Well house showed the keys and lamp in the room and the food and water bottle in inventory.
- `npm run docs:build` checked and built nine authoring pages. An independent review also checked the built site for stale links and confirmed the four hosted pages still include the analytics loader.

These checks used no paid model calls or production saves.
