# AI Adventure

AI Adventure reimagines classic text adventures and tabletop role-playing for the AI era. Players describe what they want to do in their own words. A Game Master interprets and narrates, while the engine keeps the facts straight.

**Current status** · The TypeScript starter serves a landing page and a health endpoint. The first playable adventure, *The Last Tram*, is [planned](docs/build-plans/01-the-last-tram/PLAN.md). Gameplay is still to come.

## Find your way around

- [Game requirements](GAME_REQUIREMENTS.md) describe the experience, game rules and playable steps. The requirements and plans contain puzzle spoilers.
- [Build plans](docs/build-plans/) preserve each milestone's plan and eventual results.
- [Architecture](docs/architecture/) describes the boundaries between components. [Decision records](docs/decisions/) explain why we chose them.

| Directory | Purpose |
| --- | --- |
| [engine](engine/) | Reusable game rules and Game Master logic, independent of hosting |
| [adventures](adventures/) | Built-in stories and their playthroughs |
| [authoring](authoring/) | Guides, templates and tools for adventure creators |
| [web](web/) | Browser application |
| [backend](backend/) | HTTP handlers and hosted integrations |
| [tests](tests/) | Checks that span components and the deployment package |
| [deploy](deploy/) | Turn Zero manifest and locally generated release files |

The first three directories document their future responsibilities. They contain no game implementation yet.

## Local development

You only need Node.js 24 and npm to run and build AI Adventure locally.

```sh
npm ci
npm run dev
```

Run commands from the repository root. Use `npm run check` for type checks, `npm run build` to build the site and handlers, and `npm test` to build and verify the package. The tests exercise the compiled health handler locally. Both `npm run dev` and `npm run preview` serve only the frontend.

`npm ci` also installs the [Turn Zero CLI](https://turnzero.ai/cloud/concepts/turnzero-command/) at the project's pinned version. After a build, use `npm exec -- turnzero hash --path deploy` to inspect the local package without uploading it. No global installation is needed. Review CLI updates alongside the lockfile.

## Hosting and deployment

Turn Zero Cloud hosts the [live site](https://ai-adventure-t9qt7u.ai.host/) and its backend. The [health endpoint](https://ai-adventure-t9qt7u.ai.host/api/health) returns JSON from the [TypeScript handler](backend/functions/api/health.ts).

For a [release](https://turnzero.ai/cloud/getting-started/deploy-an-application/), start with a clean checkout, run `npm ci` and `npm run build`, then check and deploy the contents of `deploy/` through Turn Zero. Submit the full manifest again if it changes. Keep secrets out of Git and the client bundle.

## Optional Codex integration

If you use Codex, [`.codex/config.toml`](.codex/config.toml) tells it where to find the [Turn Zero MCP server](https://turnzero.ai/cloud/getting-started/connect-your-tool/). To connect, run `codex mcp login turnzero` from the repository root, sign in through your browser, and start a new Codex session.
