# Run a built adventure in Electron

This is a Windows integration test of the [public npm package](https://www.npmjs.com/package/@twiddlingbits/ai-adventure). It runs a packaged copy of Electron on a GitHub runner. It needs neither the catalog nor Take a Lantern. The test files and Electron are excluded from the npm package.

## What goes in a desktop game?

1. In the author's source folder, run `ai-adventure check`, `ai-adventure test` and `ai-adventure build`. Use the printed output folder. A Classic build contains JSON rules and a Thinking build contains the module and listing. Keep the supplied art with the game.
2. Create an Electron app with the toolkit as a production dependency. Install it with `npm install @twiddlingbits/ai-adventure`. Use an Electron release with Node.js 24 or newer. Copy just the built folder into your app, for example under `games/thinking/lighthouse/`. Leave the source folder, private notes and `.env` behind.
3. In the main process, import `startPreview` from `@twiddlingbits/ai-adventure`. Call `await startPreview(folder, { send })`, then load the returned `url` in a sandboxed window. Call the returned `close()` when the window closes. See [main.mjs](main.mjs) for a working example. The hidden window, automatic clicks, logging and two-game loop are test code.
4. Package the app for your platform. This test uses Electron's [unpacked resources/app layout](https://www.electronjs.org/docs/latest/tutorial/application-distribution). A signed installer is a separate distribution step.

The player can read files shipped with the app, including solutions. If hidden rules matter, keep the adventure on a backend. The preview uses the local preview interface and forgets progress at shutdown. A desktop game that saves between launches needs additional storage support.

## Where does the AI run?

The test supplies [fixed replies](test-gm.mjs) for one command per starter game. It makes no live model calls. A real integration supplies a function `send(body, signal)` that takes the serialized model request and an abort signal and returns a compatible `Response`. The current preview labels the two built-in ways to play as assistant or paid OpenAI. A custom model needs corresponding UI work.

In Thinking the model acts as Game Master. In Classic it interprets the move and narrates the engine's ruling. A player can supply their own credentials, or a developer can pay for calls on a backend. Never ship developer credentials in a desktop app. For sponsored play, send player moves to a backend that authenticates the player, controls spending and constructs its own requests. A public endpoint that forwards arbitrary model requests would let others use the developer's budget.

Turn Zero supports [an application with no web client](https://turnzero.ai/cloud/getting-started/build-a-mobile-app-backend/). The application's backend can call a [declared upstream with a stored key](https://turnzero.ai/cloud/backend-packages/egress/). The desktop client needs no vault or platform credentials.

## Run the test

Use the manual [public npm verification workflow](../../.github/workflows/npm-verify.yml) on main. Supply the SHA-256 from the approved staging run. The first job checks the registry's default version, downloads it, compares its bytes and runs the installation checks. The Windows job takes that same archive, prepares both starter games outside the app and builds them into the app. It checks that a Classic move changes inventory and a Thinking move shows the expected reply. No site or package is published by this workflow.
