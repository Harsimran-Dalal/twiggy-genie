# Checkout and order tracking

Start at `/checkout` with a signed-in account and a populated cart. Select **Review order** to see the saved city, restaurant, line quantities, current INR prices, ETA, dietary and allergen checks, and budget warnings. The preview masks the delivery address. Use the separate approval button after reviewing the preview. For a total above INR 2,000, the second approval button appears after the server issues a new challenge. The first approval leaves the cart intact and creates zero orders.

| Interface | Operation |
|---|---|
| `POST /api/commerce/checkout/preview` | Lock and quote the signed-in user's cart. |
| `POST /api/commerce/checkout/place` | Accept JSON with `confirmation_id` and, when required, `second_confirmation_id`. Cookie writes enforce the configured origin. |
| `GET /api/orders/{order_id}` | Read the owner's latest status with a session cookie or Twiggy bearer token. The browser uses this endpoint for polling. |
| `GET /api/orders/{order_id}/events` | Stream the owner's status with a session cookie or Twiggy bearer token. |
| `DELETE /api/orders/{order_id}` | Cancel an eligible order with the owner's session and matching origin. |
| `/orders/{order_id}` | View and cancel the signed-in user's simulated order. |

The four existing MCP tools call the same services. An external MCP client controls its own human interface. Twiggy enforces challenges and receipt state at the server boundary. An external client must show the preview, obtain an explicit approval, and repeat the approval step when the server requires a second challenge.

## Transactional checkout

1. Preview locks the profile, cart and current catalogue rows, then calculates the quote in paise. It binds the random identifier's digest to the owner, cart and profile versions, saved address and coordinates, line identities and prices, and total. Issuance and expiry share the same database statement time and are exactly five minutes apart. A new preview invalidates its predecessor.
2. Placement uses the same lock order and selects the authenticated owner's unexpired confirmation row with `FOR UPDATE`. It reads prices and availability again and rechecks diet, allergens and both applicable budget caps. The entire recomputed quote must match the preview, including the address and cart contents. Budget authorization comes from the stored profile and cart policy. The placement input has no budget override.
3. At exactly INR 2,000 one approval suffices. Above that amount, the first approval attaches a separate random challenge digest to the preview. The challenge expires within two minutes and also expires with the original preview. A later request presents the matching original confirmation and second challenge. Both strings originate on the server.
4. A single transaction consumes the preview, writes the order and immutable order lines, records `PLACED` and clears the cart. The database binds one order to one preview and enforces consumed-preview and snapshot invariants. A competing request obtains the lock after the first commits and sees a consumed confirmation.

## Simulator and live updates

The placement timestamp is persisted, and each read uses database time after taking the order lock. The simulator records elapsed stages at their scheduled timestamps. It starts at `PLACED`, reaches `ACCEPTED` at 30 seconds and `PREPARING` at 60 seconds. Dispatch starts at the later of two minutes and 65% of the quoted ETA, rounded down to a second. Delivery occurs at the later of three minutes and the quoted ETA. A read can catch up through several stages in one transaction. Cancellation and tracking use the same row lock. Cancellation is valid through `ACCEPTED`, and `CANCELLED` remains terminal.

The live endpoint emits an immediate `status` snapshot and checks for changes about every three seconds. Each connection ends after about 20 seconds with a `reconnect` event, or closes on terminal status, disconnect or loss of access. Credentials are checked again before each refresh. During a stream failure the browser polls the same authenticated JSON endpoint every four seconds and periodically tries the stream again. Timers are scoped to the request or browser connection. Order progression comes from the persisted timeline. [Vercel streaming](https://vercel.com/docs/functions/streaming-functions) · [Server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)

## Verification

The full Phase 5 run passed 45 Vitest tests and four Chromium tests. The native race test used PostgreSQL 18.7 and verified that two connections were blocked on the same cart before releasing the lock. One attempt committed, the other rejected the consumed confirmation, and the cart was empty. Chromium exercised the actual browser approvals, a live status stream, forced polling fallback and cancellation on the production build. Both used a disposable loopback database.

For a repeatable native run, set `TWIGGY_DISPOSABLE_CHECKOUT_DB` to a fresh loopback PostgreSQL database and run `npm.cmd test`. The native test migrates and seeds it and refuses to proceed if it detects existing Twiggy tables. For the browser run, point `DATABASE_URL` to that seeded disposable database, set a test `SESSION_SECRET`, set `APP_ORIGIN=http://127.0.0.1:4317` and `TWIGGY_RUN_CHECKOUT_E2E=1`, build the app and run `npm.cmd run test:e2e`.
