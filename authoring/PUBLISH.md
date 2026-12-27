---
title: Publishing your adventure
order: 14
description: Choose local play, the Take a Lantern catalog, your own website, a desktop game or a mobile app.
---

# Publishing your adventure

Who do you want to play your game? If you’re handing a laptop to a friend, you can play it right now. If you want to send a link, decide whether you want someone else to run the game for you. Both Classic and Thinking work with each of the options below.

| I want to… | Start here |
| --- | --- |
| Watch someone try the first puzzle | [Run it on my computer](#run-it-on-your-computer) |
| Share a browser link without running a service | [Submit to Take a Lantern](#submit-to-take-a-lantern) |
| Keep control of the website and the game | [Host my own game](#host-your-own-game) |
| Give players a downloadable desktop game | [Package an Electron app](#package-an-electron-app) |
| Make a game for phones and tablets | [Build a mobile app](#build-a-mobile-app) |

Two questions help narrow it down. **Who pays for the Game Master’s model calls?** And **can players see the puzzle solutions?** A public source repository or a game installed on someone else’s computer exposes the files you distribute. If a mystery depends on keeping the ending secret, keep the module or rules on a server you control.

## Who pays for speech?

For Thinking, [cast the adventure](thinking/VOICES.md) with your own account. Ship the voice list in `voices/voices.json` and [pre-recorded narration](thinking/NARRATION.md) in `narration/narration.json` with its approved MP3s. For [sound effects](thinking/EFFECTS.md), include `effects/effects.json` and its listed MP3s. As with `images/images.json`, the server needs the collection to make choices. Keep it out of public browser assets. Confirm rights to distribute every clip and check the destination's submission rules first. A desktop or mobile game can play these files without a speech key. For live narration use a publisher service with a private key and budget, or let the player supply a key privately on their device. Never bundle a publisher key.

Each host funds its own live narration and connects the cast to voices in its workspace. Rehearse the transition from a recording to live dialogue with that host. Take a Lantern would use its own account if it enables live speech. This toolkit feature does not change what the catalog accepts or what the site currently offers.

## Run it on your computer

From the adventure folder, run `ai-adventure check` and `ai-adventure test`. Then choose [how to play](PLAY.md#choose-your-game-master).

- With `ai-adventure play --assistant`, ask your coding assistant to follow the folder’s `AGENTS.md`. It answers requests while its session stays active. No API key is needed.
- With `ai-adventure play --openai`, put your own key in a private `.env` in the adventure folder. Your API account pays for play.

Open the address printed in the terminal. It works on that computer. To test with a friend, let them take the keyboard and watch where they hesitate. The preview’s saves disappear when it stops.

## Submit to Take a Lantern

This is the simplest way to share a link if you’re happy for your source to be public. [Take a Lantern](https://www.takealantern.com/) provides the browser player, the Game Master and the saves for published games. Neither you nor your players need to provide an API key.

1. [Test the story](PLAY.md#test-a-change). Include a solution, a failed attempt and a recovery in `tests/`. For illustrated scenes, say which picture should change.
2. Write [a catalog listing](#write-a-catalog-listing) and decide whether to include a cover.
3. Follow the [catalog submission guide](https://github.com/twiddlingbits/ai-adventure-catalog#submit-an-adventure). Copy the source, listing, art and tests into one folder under `classic/` or `thinking/`. Add the folder name to the matching list in `catalog.json`.
4. Run the catalog checks and open a pull request. Include the intended audience, difficulty and what you playtested. For an update, explain what happens to existing saves.

A reviewer checks the submission. After the catalog change is merged, a separate website release makes it playable. Share the link once you’ve opened it in a fresh browser and tried the first move.

For generated art, check the [prompt history](thinking/ILLUSTRATIONS.md#keep-a-prompt-history) for private material before sharing the source. The catalog accepts `ART-PROMPTS.md` beside the module.

### Write a catalog listing

Take a Lantern requires the same `listing.json` for both engines. Save it beside `adventure.json` for Classic or `module.md` for Thinking. Standalone games can omit it. Without a listing, the menu has no public description.

Include exactly these three fields.

```json
{
  "description": "Two letters to deliver before high tide.\nThe mail boat is about to leave.",
  "difficulty": "Moderate",
  "duration": "10–20 min"
}
```

Give the player a reason to start without revealing the solution. Use `\n` inside the JSON string for a line break. Pick [Easy, Moderate, Hard or Expert](thinking/README.md#how-hard-should-the-game-be) for the main route. Give a time estimate on one line, up to 40 characters. Leave the ID and title in the story file. In Classic, keep `premise` there too. It opens the story when play begins.

An optional `cover.webp` goes beside the story file. Choose a wide 16∶9 image of up to 4 MiB that leaves surprises for the player.

The menu shows **Illustrations · Video · Audio** for a game with all three. It lists only the features available during play. A WebP illustration counts toward **Illustrations** and a WebM clip counts toward **Video**. **Audio** covers recordings, sound effects, background audio or live narration enabled by the host. With none of these, the card says **Text only**. Covers and cast lists alone do not count. Leave these labels out of the listing.

## Host your own game

We recommend [Turn Zero](https://turnzero.ai/), which hosts Take a Lantern. You can use any provider that runs your game server and supports the storage you choose. A static host can serve the player if you run the backend somewhere else.

For a private group, for example, give each friend access to your site and set a spending limit before sending the invitation. A Thinking opening or move usually takes one Game Master request. Three optional tool calls and one correction can bring the total to five. Plan for three parts.

1. **Build the game.** In your adventure folder run `ai-adventure build`. By default the playable files go into `dist/<engine>/<id>/` beside the source folder. They include private Game Master instructions or rules. Keep them out of the public web directory.
2. **Connect the player.** Install the published toolkit as an application dependency. Bundle the matching browser player and page template. In the backend, connect `createClassicHandler` to `/api/classic` or `createThinkingHandler` to `/api/thinking`. The bundled player calls these paths on the same origin as the page. If the backend runs elsewhere, forward the API paths through your website. The browser sends moves and displays the result. Your backend loads the game and calls the model.
3. **Keep saves and keys private.** Give each player a separate save. For persistent hosted games, apply `postgresMigrations` in order and connect the PostgreSQL store. Keep the model key in your host’s secret store. Check who can play, validate the requesting origin and limit requests and spending on the server.

See the [toolkit interfaces and examples](https://github.com/twiddlingbits/ai-adventure/blob/main/toolkit/README.md#use-the-package-in-an-app). Ask your coding assistant to use the README and types from the installed version when writing the integration.

## Package an Electron app

An Electron game can run in a desktop window without opening a local web server. Build the adventure, bundle the player and use `createLocalGame` in the main process. Connect it to a private application URL such as `adventure://game/`. Use `pgliteStore` in a writable player profile for saves that survive a restart.

The AI still needs access to a model. Let players configure their own provider credentials, or route requests through a backend you operate. Never embed your own key in the installer. If the story must stay secret, run the game itself on your backend too.

> Ask my preferences for model access and target operating systems. Use the [Electron example](https://github.com/twiddlingbits/ai-adventure/tree/main/tests/electron) to package my game. Install it in a clean profile, play the opening, quit and reopen it. Show me that the save survived. Leave publishing to me.

## Build a mobile app

For a game people can open on their phones, try the browser player on a small screen first. A link may be all you need. For an app, ask a coding assistant to build a mobile client around the [same hosted game](#host-your-own-game). The toolkit supplies the game interfaces. You still need to build, sign and distribute your app.

> Build one playable scene on a phone using my hosted game. Show the story, exits, inventory and move box. Support tapping as well as typing. For an illustrated scene, let me inspect an object and turn around when a reverse view exists. Test a dropped connection and a retry. One move should happen once, and reopening the app should restore the save.

## Before you share

- Try the game as a new player, then leave and return. Check the saved room, inventory and story. In Thinking, verify that resuming reuses the same introduction without a model call.
- If two people can play, verify that neither sees the other’s progress.
- Test a slow or interrupted move. Make sure the player can recover without spending a second turn.
- Check the public files and downloads for keys, personal details, test transcripts and unintended spoilers. Only distribute art and stories you have the right to share.
- Tell players whether they need a connection, an account or their own model key, and how long their saves last.
