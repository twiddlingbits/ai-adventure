# AI Adventure

A classic text adventure reimagined for the age of AI. This starter contains a TypeScript landing page and the Turn Zero Cloud deployment layout. Gameplay is still to come.

## Local development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check and build the site into `deploy/client/` and compile the backend into `deploy/functions/`. Run `npm run preview` to try that build locally.

## Turn Zero

The project configures the [Turn Zero MCP server](https://turnzero.ai/cloud/getting-started/connect-your-tool/) for Codex. From a trusted checkout, run `codex mcp login turnzero` and start a new session after signing in.

[Production](https://ai-adventure-t9qt7u.ai.host/) runs on Turn Zero Cloud. The [health endpoint](https://ai-adventure-t9qt7u.ai.host/api/health) returns JSON from the TypeScript handler in `functions/api/health.ts`. Vite previews the frontend only.

For a [release](https://turnzero.ai/cloud/getting-started/deploy-an-application/), start with a clean checkout, run `npm ci` and `npm run build`, then check and deploy the contents of `deploy/` through Turn Zero. Submit the full manifest again if it changes. Keep secrets out of Git and the client bundle.
