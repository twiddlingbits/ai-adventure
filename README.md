# AI Adventure

A classic text adventure reimagined for the age of AI. This starter contains a TypeScript landing page and the Turn Zero Cloud deployment layout. Gameplay is still to come.

## Local development

You only need Node.js 24 and npm to run and build AI Adventure locally.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check the code and build the frontend in `deploy/client/` and the backend in `deploy/functions/`. Run `npm run preview` to preview the frontend only.

## Hosting and deployment

Turn Zero Cloud hosts the [live site](https://ai-adventure-t9qt7u.ai.host/) and its backend. The [health endpoint](https://ai-adventure-t9qt7u.ai.host/api/health) returns JSON from the TypeScript handler in `functions/api/health.ts`.

For a [release](https://turnzero.ai/cloud/getting-started/deploy-an-application/), start with a clean checkout, run `npm ci` and `npm run build`, then check and deploy the contents of `deploy/` through Turn Zero. Submit the full manifest again if it changes. Keep secrets out of Git and the client bundle.

## Optional Codex integration

If you use Codex, [`.codex/config.toml`](.codex/config.toml) tells it where to find the [Turn Zero MCP server](https://turnzero.ai/cloud/getting-started/connect-your-tool/). To connect, run `codex mcp login turnzero` from the repository root, sign in through your browser, and start a new Codex session.
