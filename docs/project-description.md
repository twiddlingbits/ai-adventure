# Describing AI Adventure Kit

Use this copy for the UAI release. Choose one description for a README, listing or announcement. Each stands on its own. Use the sections below for additional context when it helps your readers.

## One-sentence description

AI Adventure Kit is an open-source toolkit for creating text adventures and RPGs with optional illustrations, video and audio, run by an AI Game Master.

## Short description

AI Adventure Kit is an open-source toolkit for writing, testing and running text adventures and RPGs. You write an adventure in plain English, much like a tabletop RPG module. Players describe what they want to try in their own words. An AI Game Master uses your module to decide what happens. You can add illustrations, video, narration, music and sound effects.

## Full description

AI Adventure Kit is an open-source toolkit for writing, testing and running text adventures and RPGs. You write a plain-English adventure module. Players tell the AI Game Master what they want to do, and it uses your module to describe the world, play the characters and decide what happens next.

You decide how much design help you want from a desktop AI assistant. You can make every creative decision yourself and use the assistant like a modern compiler. It assembles your story and puzzles into a playable module, connects scenes to your artwork and recordings, and checks that the game runs.

If you want creative help, ask the assistant to develop a character, suggest a puzzle or playtest an unexpected solution. With the right tools, it can also generate illustrations, video, voices and sound effects under your direction.

During play, the harness gives the Game Master a private notebook, a note editor and a calculator.

AI Adventure Kit supports the [Universal Adventure Interface (UAI)](https://github.com/twiddlingbits/universal-adventure-interface). You can list your game in the [Universal Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog) and bring the same adventure to a terminal, your own app or [Take a Lantern](https://www.takealantern.com/) without rewriting it.

The kit includes a sample adventure, author guides and command-line tools. It uses UAI’s terminal, browser player and game server. UAI handles saves and undo. The browser player handles media playback, including narration and background music.

## How the AI Game Master uses your module

Write the adventure you would hand to a friend to run as Game Master. Describe the places, people, secrets and puzzles. Specify a solution when it matters, or give the Game Master room to accept a clever alternative.

For example, if a player leaves a lantern burning in a cave, the Game Master can record where it was left. When the player returns, the module’s instructions about oil consumption determine whether the lantern is still lit.

## How players interact

Players can type commands throughout the game. In illustrated scenes they can also click and drag. For example, clicking a marked exit asks the Game Master to try that route. A locked gate can still block the way.

## Take a Lantern

[Take a Lantern](https://www.takealantern.com/) covers the cost of running the AI Game Master. Players need only a browser, with no AI subscription or API key. The [Universal Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog) lists games built with both [AI Adventure Kit](https://github.com/twiddlingbits/ai-adventure-kit) and [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit).

To submit your adventure for free publication on Take a Lantern, open a [pull request in the Universal Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog#submit-an-adventure).

## Try AI Adventure Kit

[Play for free on Take a Lantern](https://www.takealantern.com/#adventures). Choose a Thinking adventure and the site supplies the AI Game Master.

To play locally with your own AI service, follow these two steps.

1. Make sure [Node.js](https://nodejs.org/en/download) is installed. If you need it, choose the LTS version.
2. Open your terminal and run this command.

   ```sh
   npx universal-adventure-interface serve --engine ai-adventure-kit
   ```

UAI opens a browser showing games written with AI Adventure Kit. You can browse without a model. Starting a game requires a configured AI service and may incur charges.

## Project history

Anthony Wood wrote and published text adventures for the TRS-80 and Commodore 64 in high school in the early 1980s. He also developed his own adventure programming language. About 40 years later, he created AI Adventure Kit to explore what modern AI could bring to those games.

## Writing guidance

- Use **AI Adventure Kit** for the toolkit, **Thinking** for its engine, `ai-adventure-kit` for the npm package and `aak` for the command.
- For readers who want to design a classic-style text adventure with rules written in either TypeScript or JSON, mention our sister project, [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit).
- Distinguish optional AI help during authoring from the AI Game Master’s role during play. Check how a game was made before describing it as entirely human-authored. Follow each community’s disclosure rules.
- Give players the website link and authors the guides or repository. Save file formats and setup details for technical readers. Make clear that media are optional.

## Project links

| Resource | Link |
| --- | --- |
| Play adventures | [Take a Lantern](https://www.takealantern.com/) |
| Authoring guides | [Write your own adventure](https://www.takealantern.com/authoring/index.html) |
| Source code | [AI Adventure Kit on GitHub](https://github.com/twiddlingbits/ai-adventure-kit) |
| npm package | [ai-adventure-kit](https://www.npmjs.com/package/ai-adventure-kit) |
| Universal Adventure Interface (UAI) | [universal-adventure-interface](https://github.com/twiddlingbits/universal-adventure-interface) |
| Universal Adventure Catalog | [universal-adventure-catalog](https://github.com/twiddlingbits/universal-adventure-catalog) |
| Releases | [GitHub Releases](https://github.com/twiddlingbits/ai-adventure-kit/releases) |
| Project background | [About Take a Lantern](https://www.takealantern.com/about.html) |
| Adventure game history | [History of Adventure](https://www.takealantern.com/history.html) |
