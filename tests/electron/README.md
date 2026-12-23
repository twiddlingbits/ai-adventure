# Run a built adventure in Electron

This is a Windows integration test of the [public npm package](https://www.npmjs.com/package/@twiddlingbits/ai-adventure). It runs a packaged copy of Electron on a GitHub runner. It needs neither the catalog nor Take a Lantern. The test files and Electron are excluded from the npm package.

## What goes in a desktop game?

1. In the author's source folder, run `ai-adventure check`, `ai-adventure test` and `ai-adventure build`. Use the printed output folder. A Classic build contains JSON rules and a Thinking build contains the module and listing. Keep the supplied art with the game.
2. Create an Electron app with the toolkit as a production dependency. Install it with `npm install @twiddlingbits/ai-adventure @electric-sql/pglite`. Use an Electron release with Node.js 24 or newer. Copy just the built folder into your app, for example under `games/thinking/lighthouse/`. Leave the source folder, private notes and `.env` behind.
3. Register the secure `adventure` scheme before Electron is ready. In the main process, open `pgliteStore` under the user data directory and pass it and your model transport to `createLocalGame`. Register that function with `session.protocol.handle` and load `adventure://game/` in a sandboxed window. Unregister it and close the store before exiting. See [main.mjs](main.mjs) for a working example. The hidden window, automatic clicks, logging and two-game loop are test code.
4. Package the app for your platform. This test uses Electron's [unpacked resources/app layout](https://www.electronjs.org/docs/latest/tutorial/application-distribution). A signed installer is a separate distribution step.

The player can read files shipped with the app, including solutions. If hidden rules matter, keep the adventure on a backend. The app runs the player, game handlers and PGlite in process without an HTTP listener. Each storage directory belongs to one local profile. New PGlite saves persist across launches.

## Where does the AI run?

The test supplies [fixed replies](test-gm.mjs) for one command per starter game. It makes no live model calls. A real integration supplies a function `send(body, signal)` that takes the serialized model request and an abort signal and returns a compatible `Response`. Set a spending limit in your own transport for paid play.

In Thinking the model acts as Game Master. In Classic it interprets the move and narrates the engine's ruling. A player can supply their own credentials, or a developer can pay for calls on a backend. Never ship developer credentials in a desktop app. For sponsored play, send player moves to a backend that authenticates the player, controls spending and constructs its own requests. A public endpoint that forwards arbitrary model requests would let others use the developer's budget.

Turn Zero supports [an application with no web client](https://turnzero.ai/cloud/getting-started/build-a-mobile-app-backend/). The application's backend can call a [declared upstream with a stored key](https://turnzero.ai/cloud/backend-packages/egress/). The desktop client needs no vault or platform credentials.

## Run the test

The [preparation workflow](../../.github/workflows/npm-publish.yml) plays both starters before publication. After publication, use the manual [public npm verification workflow](../../.github/workflows/npm-verify.yml) on main. Supply the SHA-256 from the publication run. The first job checks the registry's default version, downloads it, compares its bytes and runs the installation checks. The Windows job takes that same archive, prepares both starter games outside the app and builds them into the app. It checks that a Classic move changes inventory and a Thinking move shows the expected reply. Both saves must survive closing and reopening the database. No site or package is published by this workflow.
