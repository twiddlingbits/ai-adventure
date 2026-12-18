# AI Adventure

A classic text adventure reimagined for the age of AI. This starter contains a TypeScript landing page and the Turn Zero Cloud deployment layout. Gameplay is still to come.

## Local development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check and build the site into `deploy/client/`. Run `npm run preview` to try that build locally.

## Turn Zero

The project configures the [Turn Zero MCP server](https://turnzero.ai/cloud/getting-started/connect-your-tool/) for Codex. From a trusted checkout, run `codex mcp login turnzero` and start a new session after signing in.

Before the first [deployment](https://turnzero.ai/cloud/getting-started/deploy-an-application/), create or select the serverless application, add its ID as `application` in `deploy/manifest.json`, and submit the manifest. Build the client and check the `deploy/` folder with Turn Zero before publishing. The starter requests no backend services. Keep secrets in Turn Zero and out of the client bundle.
