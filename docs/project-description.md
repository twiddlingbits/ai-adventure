# Describing AI Adventure

Use this reference for READMEs, listings, articles, announcements and outreach. Choose the length and examples that suit the reader. For implementation details, follow the authoring guides for the installed version.

## One-sentence description

AI Adventure is an open-source toolkit for creating text adventures and RPGs with optional illustrations, video and audio, run by an AI Game Master.

## Short description

AI Adventure is an open-source toolkit for writing, testing and running text adventures and RPGs. Players describe what they want to try in their own words. In Classic, the engine applies rules written by the author. In Thinking, the AI plays the role of Game Master using a plain-English adventure module, much like a traditional tabletop RPG module. Illustrations, video, narration, music and sound effects are optional.

## Full description

AI Adventure is an open-source toolkit for writing, testing and running text adventures and illustrated RPGs. It includes two engines.

- **Classic** uses an AI model as a sophisticated natural-language parser. It translates the player's words into one or more calls to the engine. The engine applies the rules you write in JSON to determine which actions are allowed and whether each action succeeds.
- **Thinking** lets you write an adventure in plain English, much like a traditional tabletop RPG module. The AI plays the role of Game Master, using your module as its guide to describe the world, play the characters and decide what happens on each turn. The AI Adventure harness gives the Game Master a private notebook, a note editor and a calculator. It also handles saved games, undo, illustrations, video, narration, sound effects and background music.

The toolkit includes a browser player, a game server, starter adventures, command-line tools and authoring guides. It's designed to work with a desktop AI assistant. You decide how much creative assistance you want. Your assistant can handle the mechanics of implementing your designs, work with you on the world and puzzles, or help you playtest. With the appropriate tools, it can also generate illustrations, video, voices and sound effects under your direction.

Run your adventures locally, integrate them into your own desktop or mobile app, host them on your website or submit them for free publication on [Take a Lantern](https://www.takealantern.com/).

## Who decides what happens?

### Classic

The author defines the rooms, objects, vocabulary, puzzles and rules. The AI can parse a short command or a longer sentence and make one or more calls to the Classic engine using the actions and targets the author defined.

> Pick up the brass key, unlock the wooden door and go through it.

The AI can ask the engine to execute those actions in sequence. The engine determines which actions are allowed and whether each action succeeds according to the author's rules. If the brass key doesn't fit, the door stays locked. The engine maintains the state of the world and the AI narrates the result.

Classic suits traditional puzzle games, recreations of historical adventures and authors who want precise control over outcomes.

### Thinking

Write the adventure you would hand to a friend to run as Game Master. Describe the places, people, secrets, puzzles and intended solutions. You can specify exactly how to solve a puzzle or give the Game Master room to accept a clever alternative.

The AI runs the game using that module as its guide. The harness gives the Game Master tools to use during play. For example, it can record in its private notebook that the player left a lantern burning in a cave, or use its calculator to total the cost of supplies at a merchant's stall.

Thinking supports both traditional text adventures with specific puzzle solutions and open-ended RPGs.

## How players interact

Either engine can run an entirely text-based adventure. In Thinking, authors can add illustrations, video, character voices, narration, sound effects and music wherever they help tell the story.

Players can type what they want to do. In illustrated adventures they can also point, click and drag. For example, players can click a marked exit on a room illustration to move to another location.

## The role of the author

You can write every word, design every puzzle, draw every illustration and record every sound yourself. Your desktop AI assistant can simply handle the mechanics of implementing your designs, much as a compiler turns a programmer's source code into a working application.

You can also use your assistant as a creative partner. Ask it to suggest alternative puzzle designs, look for contradictions in the story, try unexpected moves or generate media under your direction. An individual author can take on projects that might otherwise require a team of programmers, artists, animators and sound designers.

Distinguish the two roles of AI when describing a game.

- **During authoring**, the author chooses how much creative help to use. All the creative material can be human-authored.
- **During play**, both engines use generative AI. In Classic the AI parses requests and narrates results. In Thinking it plays the Game Master and judges the player's actions.

## Take a Lantern

[Take a Lantern](https://www.takealantern.com/) is a free website for playing and publishing adventures created with AI Adventure. Take a Lantern covers the token costs of running the AI Game Master models. Players can play in their browsers without an AI subscription or an API key.

The site includes recreations of the original 1976 and 1977 versions of *Colossal Cave Adventure* alongside modern text and illustrated adventures. Authors can test their games locally and submit them for free publication. The site is also a working example of building a website with the open-source toolkit.

## Project history

Anthony Wood wrote and published a handful of text adventures for the TRS-80 and Commodore 64 while in high school in the early 1980s. He also developed his own adventure programming language.

After a long break from adventure games of about 40 years, he returned to the hobby and created AI Adventure to explore what modern AI could bring to the games he enjoyed writing and playing as a youth.

## Writing guidance

- Lead with what authors and players can do. Use engaging marketing language where appropriate. Keep claims accurate and credible. Show an interesting feature in action and avoid hype.
- Use **AI Adventure** for the toolkit, **Take a Lantern** for the website and `ai-adventure` for the npm package and command. Use **Game Master** for the role.
- Describe Thinking as writing in plain English or plain text, like a tabletop RPG module. Save Markdown, YAML and file formats for readers who need technical details. Explain that the AI runs the game using the module as a guide.
- For Classic, describe the AI as a **sophisticated natural-language parser**. Explain that the engine applies the author's rules to decide what happens. Use the key and door example when a reader wants to know how a sentence becomes several engine calls.
- For communities concerned about AI-generated work, explain the author's control over creative decisions. Use the compiler analogy if the assistant handled implementation alone. Check how the particular game was made before calling its creative content entirely human-authored. Disclose runtime AI and respect each community's rules.
- Make clear that media are optional and that players can type even when an illustration supports point-and-click or drag-and-drop actions.
- Link developers and prospective authors to the [repository](https://github.com/twiddlingbits/ai-adventure) and players to [Take a Lantern](https://www.takealantern.com/). Include both when useful.

## Project links

| Resource | Link |
| --- | --- |
| Play adventures | [Take a Lantern](https://www.takealantern.com/) |
| Authoring guides | [Write your own adventure](https://www.takealantern.com/authoring/index.html) |
| Source code | [AI Adventure on GitHub](https://github.com/twiddlingbits/ai-adventure) |
| npm package | [ai-adventure](https://www.npmjs.com/package/ai-adventure) |
| Adventure Catalog of Games | [ai-adventure-catalog](https://github.com/twiddlingbits/ai-adventure-catalog) |
| Releases | [GitHub Releases](https://github.com/twiddlingbits/ai-adventure/releases) |
| Project background | [About Take a Lantern](https://www.takealantern.com/about.html) |
| Adventure game history | [History of Adventure](https://www.takealantern.com/history.html) |
