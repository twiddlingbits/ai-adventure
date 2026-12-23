# AI Adventure

Write a Classic puzzle in JSON or a Thinking adventure module in English. Play either in a browser with your coding assistant as Game Master or with paid OpenAI API calls. Use Node.js 24 or newer.

```sh
npm install --global https://github.com/twiddlingbits/ai-adventure/releases/download/v0.2.0/twiddlingbits-ai-adventure-0.2.0.tgz
ai-adventure create river-crossing --thinking
cd river-crossing
ai-adventure check
ai-adventure test
ai-adventure play --assistant
```

For Classic use `ai-adventure create lost-kite --classic`. The generated `AGENTS.md` explains playtesting. Use `ai-adventure guide --classic` or `ai-adventure guide --thinking` to find the bundled authoring guides.

### Two ways to play locally

- **Your coding assistant.** Leave `ai-adventure play --assistant` running and open the printed address. In the same project ask your assistant to read `AGENTS.md` and run the Game Master loop in a second terminal. It reads pending requests with `ai-adventure gm next --wait` and responds with `ai-adventure gm reply`. This uses your assistant's existing session. No API key is required. This is the default for `play`.
- **Paid OpenAI API.** Put `OPENAI_API_KEY=your-key-here` in a private `.env` beside your story file. Supply your own key locally and run `ai-adventure play --openai`. The local server sends moves and story context to OpenAI. It limits each preview process to 100 model requests.

The local game lasts until you stop the preview. Keep `.env`, `.ai-adventure/` and any private notes out of submissions. Public players use the host's Game Master. Authors never need to submit API credentials.

### Build and share

Run `ai-adventure build` in the source folder. The output is in a sibling `dist/<engine>/<id>/` directory. Use `--out <folder>` for another output root outside the source. Share a reviewed source folder with its tests for catalog submission. Keep builds server-side because they contain private story directions.
