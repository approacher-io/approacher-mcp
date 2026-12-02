# approacher MCP server

Let Claude Code, Claude Desktop, Cursor or any MCP client work with your [approacher](https://approacher.io/en/for-claude-code/?o=mcp-github) campaigns: build a list, add contacts to a campaign, check who replied.

approacher is a desktop app for B2B prospecting. It runs on your own computer, with your own connection, and you review what goes out. This server is a thin bridge to it: it only talks to the app on `127.0.0.1`. No data goes through any server of ours.

[![approacher MCP server](https://glama.ai/mcp/servers/approacher-io/approacher-mcp/badges/score.svg)](https://glama.ai/mcp/servers/approacher-io/approacher-mcp)

## Tools

| Tool | What it does |
| --- | --- |
| `estado` | App version, whether campaigns are running, today's limits |
| `listar_campanhas` | Campaigns with id, status and counts |
| `listar_conversas` | Latest conversations where a contact replied |
| `adicionar_contatos` | Saves contacts and optionally adds them to a campaign (the campaign keeps the app's limits and schedule) |

## Skills

Pair it with [linkedin-prospecting-skills](https://github.com/approacher-io/linkedin-prospecting-skills): four Claude Code skills (message writer, prospect list builder, reply triage, campaign checkup) that use these tools.

## Setup

1. Install approacher (Windows, macOS or Linux) from [approacher.io](https://approacher.io/?o=mcp-github). There is a free trial.
2. In the app, open **Settings, Integrations** and turn on the local API.
3. Add the server to your client.

Claude Code:

```
claude mcp add approacher -- npx -y github:approacher-io/approacher-mcp
```

Claude Desktop, Cursor and others (`mcpServers` config):

```json
{
  "mcpServers": {
    "approacher": { "command": "npx", "args": ["-y", "github:approacher-io/approacher-mcp"] }
  }
}
```

The server finds the token and port the app saves in its data folder. To point it somewhere else, set `ABORDY_API_TOKEN` and `ABORDY_API_PORTA`.

## Try it on Glama

The [Glama listing](https://glama.ai/mcp/servers/approacher-io/approacher-mcp) lets you browse the tools, check the quality score and test the server in [MCP Inspector](https://glama.ai/mcp/inspector) before installing.

## Security

- Listens on stdio only. Calls go to `http://127.0.0.1:<port>` with a bearer token.
- The local API is off by default. You turn it on, and you can rotate or turn off the token any time in the app.
- The app rejects requests whose Host or Origin is not its own, so a web page cannot reach it.
- No dependencies.

## Requirements

Node.js 18 or newer, and the approacher app open.

## License

MIT
