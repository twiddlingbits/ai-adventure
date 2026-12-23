# AI Adventure

**Build a text adventure that understands the player’s own words.**

> “Can I slip a coin out from under the dragon’s nose if I wait until it snores?”

In AI Adventure, you can try exactly that. The AI Game Master translates the request into game actions. The Classic engine checks the author’s JSON rules, updates the world and gives the Game Master the result to narrate.

[Explore Take a Lantern](https://www.takealantern.com/) · [Write an adventure](authoring/README.md) · [See the starter game](authoring/templates/starter.json)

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
