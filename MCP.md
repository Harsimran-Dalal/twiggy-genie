# Twiggy MCP

The Next.js Node route is `http://localhost:3000/mcp` locally and `https://YOUR-DOMAIN.vercel.app/mcp` after deployment. It uses the official TypeScript SDK 1.32.3 Web Standard Streamable HTTP transport. Every request resolves its own `Authorization: Bearer <token>` before tool dispatch. An `Origin` header, when supplied, must match `APP_ORIGIN`. Clients such as the SDK and Codex can connect without an Origin. [MCP transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) · [MCP TypeScript SDK server guide](https://ts.sdk.modelcontextprotocol.io/server)

The transport handles initialization, initialized notifications, listing and tool calls with request-scoped state and JSON responses. Authenticated GET and DELETE requests receive HTTP 405 with `Allow: POST`. POST bodies are capped at 32 KiB. Each tool has Zod-validated input, a published output schema that includes typed errors, structured data and a readable summary. Approval identifiers are carried in structured data for the client to use after approval.

| Tool | Typical input |
|---|---|
| `search_restaurants` | `{"cuisine":"South Indian"}` |
| `get_menu` | `{"restaurant_id":"R001"}` |
| `add_to_cart` | `{"dish_id":"D0001","quantity":1}` |
| `view_cart` | `{}` |
| `preview_order` | `{}` |
| `place_order` | `{"confirmation_id":"<from preview>"}` after approval |
| `track_order` | `{"order_id":"<from placement>"}` |
| `cancel_order` | `{"order_id":"<from placement>"}` before preparation |

`add_to_cart` also accepts `operation: "set"` with a dish and quantity, `"remove"` with a dish, `"swap"` with a dish and `replacement_dish_id` and optional quantity, and `"clear"` on its own. For totals above INR 2,000, the first placement call issues `second_confirmation_id`. After a separate affirmative response, supply it with the original `confirmation_id`. An external client owns the human approval interface. [Catalogue filters and policy](COMMERCE.md) · [Checkout and approval design](CHECKOUT.md)

## Automated smoke test

Use a seeded simulator database and configure its runtime `DATABASE_URL`, `SESSION_SECRET` and `APP_ORIGIN`. In one PowerShell terminal, run the app on loopback. [Database setup](DATABASE.md)

```powershell
Set-Location -LiteralPath 'D:\Twiggy Genie'
npm.cmd run dev -- --hostname localhost
```

In another terminal, run the official SDK smoke client.

```powershell
npm.cmd run smoke:mcp -- http://localhost:3000
# After Vercel deployment, substitute the actual simulator origin.
npm.cmd run smoke:mcp -- https://YOUR-DOMAIN.vercel.app
```

Each run creates fresh evaluation users and places and cancels one simulated order. The command prints check results without credentials or approval handles. On Vercel, the hosting layer must allow public access to `/api/eval/token` and access to `/mcp` with Twiggy's bearer credential.

## Issue a token for manual testing

In PowerShell, set the base URL to your simulator origin and assign the token to a shell variable.

```powershell
$twiggyBase = 'http://localhost:3000'
$twiggyProfile = @{ diet = 'veg'; allergens = @('peanut'); city = 'Bengaluru'; budget = 500 } | ConvertTo-Json -Compress
$env:TWIGGY_MCP_TOKEN = (Invoke-RestMethod -Method Post -Uri "$twiggyBase/api/eval/token" -ContentType 'application/json' -Body $twiggyProfile).token
```

## MCP Inspector

### Inspector 2.x

1. Under **Add Servers**, enter `twiggy` as the server ID, select `streamable-http`, enter `http://localhost:3000/mcp` (or the hosted endpoint), and click **Add**.
2. Open **Settings** on the new **twiggy** server card. Under **Headers**, set the name to `Authorization` and the value to `Bearer <your Twiggy evaluation token>`. Save the settings.
3. Turn on the connection from the card and open **Tools**. Twiggy should show eight tools.

Remove the header when finished. Inspector 2.x stores custom headers in its local server catalog. [Inspector web client guide](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web#servers)

### Inspector 0.22.0

1. From the shell with the token, put the header value on the clipboard and launch Inspector. Version 0.22.0 supports the workspace's Node 24.12 runtime.

   ```powershell
   Set-Clipboard -Value ("Bearer " + $env:TWIGGY_MCP_TOKEN)
   npx.cmd -y @modelcontextprotocol/inspector@0.22.0
   ```

2. In the opened local tab, select **Streamable HTTP** and **Via Proxy**. Set the URL to `http://localhost:3000/mcp` or the hosted `/mcp` URL.
3. Expand **Authentication**. Under **Custom Headers**, click **Add**, set the name to `Authorization` and paste the clipboard into the value. Enable the header, then click **Connect**.
4. Open **Tools**, click **List Tools**, and call `get_menu` with `{"restaurant_id":"R001"}`. For a manual checkout, use the table above and review the preview before placing the order.
5. When finished, remove the custom header in Inspector and clear the clipboard with `Set-Clipboard -Value 'cleared'`. The pinned Inspector saves custom headers in local browser storage while configured. [MCP Inspector documentation](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector)

## Codex CLI

Run these from the shell that minted the token so Codex inherits `TWIGGY_MCP_TOKEN`.

```powershell
codex.cmd mcp add twiggy --url "$twiggyBase/mcp" --bearer-token-env-var TWIGGY_MCP_TOKEN
codex.cmd mcp list
codex.cmd
```

In Codex, ask it to list Twiggy's tools and call `view_cart`. The Codex config stores the environment variable name. A separately launched IDE must inherit the current shell environment to use that variable. Mint a fresh token after expiry. [Codex MCP configuration](https://developers.openai.com/codex/mcp)
