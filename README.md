# AI Adventure

**AI Adventure is an open source adventure authoring system with two game engines, Classic and Thinking.**

**Classic** implements a rules engine that can implement virtually any text adventure as a JSON adventure file (and uses an LLM as a fancy parser).

**Thinking** uses an LLM to think, be creative, and be the Game Master. The adventure is described in an English-language file similar to any traditional RPG module. Thinking also supports illustrations and lets players mix point-and-click play with typed instructions.

[Play on Take a Lantern](https://www.takealantern.com/) · [Write an adventure](authoring/README.md)

## What’s in this repository?

- The [Classic rules engine](engine/classic/), the [Thinking engine](engine/thinking/) and its [AI Game Master](backend/thinking/).
- [Authoring guides](authoring/README.md), sample adventures and tools to build and test your own games.
- [Adventure games](adventures/README.md), including test games and a [published catalog](adventures/catalog.json). Two of the Classic games are rewrites of *Colossal Cave Adventure* from Fortran. Try [Will Crowther’s original](adventures/classic/catalog/colossal-cave-original/) or [Don Woods’s 350-point expansion](adventures/classic/catalog/colossal-cave-350/).
- The [source code](web/) for [Take a Lantern](https://www.takealantern.com/), the website where you can play the published adventures.

## How AI Adventure works

Who decides what happens when the player tries something? In Classic, the author’s rules decide. In Thinking, the AI Game Master makes the call using the author’s adventure module.

### Classic

The Classic rules engine is a modern cousin of the [Micro Adventure Language](https://github.com/twiddlingbits/anthonys-early-code/tree/main/TRS-80/micro-adventure-language) I wrote in high school. This time I had a few more decades of programming experience and a very smart AI to write the code.

The author describes the rooms, objects and rules in a single [JSON file](authoring/classic/templates/starter.json). The AI translates what you type in English into one or more calls to the Classic engine. Say you type “Pick up the brass key, unlock the gate and go through.” The engine handles each action in order, applying the author’s rules as it goes. If the key doesn’t fit, you’re still on the same side of the gate. The AI tells you what happened. Classic adventures are text only.

### Thinking

The author writes an [adventure module](adventures/thinking/catalog/telling-the-bees/module.md) in plain English, much like one you’d prepare for a tabletop RPG. It describes the world, the places you can explore, the characters and the puzzles.

The AI model is the Game Master. On each turn it reads the module, its instructions and a private notebook it keeps in plain text. There’s a little software wrapped around it, but that’s basically it. You tell it what you do. It plays the characters, decides what happens and makes notes for next time.

What if you try to talk the guard into letting you through? The author might write, “The guard never opens the gate. The player must find the brass key.” Or the module might say, “The guard is desperate to get home before dark.” In that version, the Game Master can decide whether your offer to finish the guard’s shift is convincing.

Thinking adventures can be text only or illustrated. In an illustrated adventure, you can click on objects in a scene or drag an item from your pack onto something you’d like to use it on.

## Authoring docs

Start with [the authoring guide](authoring/README.md). For Classic, see the [JSON reference](authoring/classic/FORMAT.md) and [starter game](authoring/classic/templates/starter.json). For Thinking, choose between [puzzles with specific solutions](authoring/thinking/CLASSIC.md) and [an open-ended RPG](authoring/thinking/RPG.md).

## How to create your own adventure

I used [Codex](https://openai.com/codex/) to build AI Adventure and the Take a Lantern website. Any coding assistant that can read and write files on your computer will work. Open this repository in your assistant and tell it what you have in mind. Try something like this.

> Help me write a ten-minute mystery in a lighthouse. The light has gone out, the keeper is missing and a ship is approaching the rocks. Read the authoring guide, help me choose an engine and ask me how hard I want the puzzles to be. Then build the first scene and show me how to play it.

## For your AI

Read [AGENTS.md](AGENTS.md) and the guide for the chosen engine, [Classic](authoring/classic/README.md) or [Thinking](authoring/thinking/README.md). Create one [source folder](adventures/README.md) in the engine’s test directory. Add the draft to the [local menu](adventures/local-menu.json). Keep it out of the public catalog until the author approves it.

### Build and play locally

Install Node.js 24. From the repository root, run these commands.

```sh
npm ci
npm run dev
```

Once the server starts, open the address it prints in your terminal (normally `http://127.0.0.1:5173/`). This runs a recorded journey through *The Last Tram* on your computer. No API key is needed.

For a new game, run `npm run build:adventure` to validate the local menu and build its games in `dist/adventures/`. To check a single draft, pass its source folder after `--`. Edit the source files and rebuild after changes.

For free-form play, put `OPENAI_API_KEY` in `backend/.env` and run `npm run dev:adventures`. Open the local menu at the address printed in your terminal (normally `http://127.0.0.1:5203/`). OpenAI charges for these calls. Keep keys and saves private. See the [Classic](scripts/classic/README.md) and [Thinking](scripts/thinking/README.md) setup guides for costs and limits.

Run `npm run check` and `npm test` to check the code, build the website and run the offline tests. Run `npm run docs:build` to check the author guides. See the [architecture](docs/architecture/), [design decisions](docs/decisions/) and [build plans](docs/build-plans/). Some examples contain puzzle solutions.

[MIT license](LICENSE)
