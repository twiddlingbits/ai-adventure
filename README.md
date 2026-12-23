# AI Adventure

**Write a computer adventure that players can explore in their own words.**

[Play Take a Lantern](https://www.takealantern.com/) · [Write an adventure](authoring/README.md) · [See the starter game](authoring/templates/starter.json)

## How AI Adventure works

Take a Lantern has two game engines. This branch contains the Classic engine and its authoring tools.

### Classic

The Classic rules engine is a modern cousin of the [Micro Adventure Language](https://github.com/twiddlingbits/anthonys-early-code/tree/main/TRS-80/micro-adventure-language) I wrote in high school. This time I had a few more decades of programming experience and a very smart AI to write the code.

The author describes the rooms, objects and rules in one JSON file. When you type “Unlock the gate with the brass key,” the AI translates your English into a call to the Classic engine. The engine checks whether you have the key and whether it fits, then updates the game. The AI tells you what happened. Classic adventures are text only.

### Thinking

The author writes an **adventure module** in plain English, much like one you’d prepare for a tabletop RPG. It describes the world, the places you can explore, the characters and the puzzles.

The AI model is the Game Master. On each turn it reads the module, its instructions and a private notebook it keeps in plain text. There’s a little software wrapped around it, but that’s basically it. You tell it what you do. It plays the characters, decides what happens and makes notes for next time. The author decides how much room it has to improvise.

Thinking adventures can be text only or illustrated. In an illustrated adventure, you can click on objects in a scene or drag an item from your pack onto something you’d like to use it on.

## Try it locally

Install Node.js 24, then run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [the offline preview](http://127.0.0.1:5173/) to rehearse a recorded journey through *The Last Tram*. No API key is needed.

For free-form play, put `OPENAI_API_KEY` in `backend/.env`, run `npm run dev:live` and open [the live preview](http://127.0.0.1:5176/). OpenAI charges for these calls. Keep your key and local saves private.

## Write your own adventure

Open this repository in Codex or your preferred coding assistant. Try this prompt.

> Read the author guide and starter game. Help me design a ten-minute mystery in a lighthouse. Ask me what the player should discover, then write a playable first room and test two ways of solving its puzzle.

Start with the [author guide](authoring/README.md). The [format reference](authoring/FORMAT.md) explains the JSON. The [starter cases](authoring/templates/) show how to test a solution without paying for model calls.

## Contribute

Run `npm run check` and `npm test` before submitting changes. See the [architecture](docs/architecture/), [design decisions](docs/decisions/) and [build plans](docs/build-plans/). Some examples contain puzzle solutions.

[MIT license](LICENSE)
