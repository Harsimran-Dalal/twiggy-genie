# Twiggy Genie database

See [AUTHENTICATION.md](AUTHENTICATION.md) for account credentials, the Phase 3 migration, rate limits and the evaluation token contract.

The application uses PostgreSQL through Drizzle and `pg` in the Next.js Node runtime. The pool initializes on the first database call, with at most five clients per warm instance and a five-second idle timeout. On Vercel, `attachDatabasePool` lets Fluid Compute clean up idle clients before suspension. Use Neon's pooled endpoint for runtime traffic and a direct endpoint for schema changes. [Neon and Drizzle](https://neon.com/docs/guides/drizzle) · [Vercel pool lifecycle](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#database-connection-pool-management)

## Configure a database

In the Neon Connect dialog, choose the intended development branch and database. Copy the two URLs into your ignored `.env.local` or existing local environment file. Use the connection options provided by Neon, including TLS settings. Keep the test database on a separate empty branch or database.

Use `sslmode=verify-full` for Neon URLs to verify both the certificate chain and hostname. For existing URLs, the runtime and maintenance pools explicitly retain node-postgres’s current full-verification behavior when a URL uses the `prefer`, `require`, or `verify-ca` aliases without an explicit libpq compatibility opt-in. [PostgreSQL SSL verification](https://www.postgresql.org/docs/current/libpq-ssl.html)

| Setting | Use |
|---|---|
| `DATABASE_URL` | Pooled Neon URL, with `-pooler` in the endpoint hostname. Used by the Node runtime and the default read-only validation command. Set this server-side in Vercel for the intended environment. |
| `DATABASE_URL_UNPOOLED` | Direct URL for local migration and seeding. The Vercel runtime only needs the pooled URL. |
| `TEST_DATABASE_URL` | Direct URL for a dedicated test database. The CLI selects it only through `--test` and rejects a match against the configured runtime or direct target. |

## Migrate, seed and verify

Run from the workspace root in PowerShell. First set the dedicated test URL to exercise the remote PostgreSQL path.

```powershell
npm.cmd run data:validate
npm.cmd test
npm.cmd run db:migrate -- --test
npm.cmd run db:seed -- --test
npm.cmd run db:seed -- --test
npm.cmd run db:validate -- --test
```

For the selected development branch, run `npm.cmd run db:migrate`, `npm.cmd run db:seed`, and `npm.cmd run db:validate`. Run migration and seeding as explicit maintenance commands against the intended target. Vercel builds and cold starts require neither. For schema revisions, use `npm.cmd run db:generate -- --name=descriptive_name`, review the SQL and apply it through the migration journal. The Phase 2 migrations extend the initial catalogue migration and retain its history.

The seed reads the organizer's restaurant and dish JSON, preserves their IDs, converts rupee prices to integer paise and inserts missing rows in a single transaction. Repeated runs preserve existing rows, including catalogue availability updates and user-generated data. `npm.cmd run db:seed -- --validate` checks the import without credentials. The database validator reads a consistent, read-only snapshot and checks 120 restaurants, 3,000 dishes, every original ID and dish-to-restaurant mapping, 25 dishes per restaurant and all seven allergen categories. `data:validate` additionally validates the source city and closure counts and the structure of the 40 evaluation intents.

## What the schema protects

| Domain | Tables and invariants |
|---|---|
| Identity | `users`, `user_profiles`, `sessions`, `api_tokens`. Web users have a case-insensitively unique email and a password hash. Synthetic evaluation users have separate IDs. Sessions and tokens store digests, expiry and revocation, with token scopes for evaluation and Genie. |
| Catalogue | `restaurants`, `dishes`. Original text IDs remain primary keys. Each dish references its restaurant. The database restricts dish and profile allergen arrays to gluten, tree nut, peanut, soy, dairy, egg and shellfish codes. Spice levels cover the actual source range of 0–5. |
| Cart and approval | `carts`, `cart_items`, `order_previews`. Each user has one current cart. Composite keys enforce a single restaurant per cart. Edits advance versions. Previews bind to an owned cart, restaurant, cart version, profile version, immutable quotation and expiry. New previews start unconsumed. The consumption update uses the database clock and rejects stale, invalidated or expired previews. Totals above INR 2,000 require a live second challenge at consumption. |
| Orders | `orders`, `order_items`, `order_status_history`. One consumed preview backs at most one order. The order copies the preview snapshot and totals. Line inserts must match the stored snapshot. Database triggers protect historical snapshots and item rows from edits. Status and status history remain separately queryable. |
| Genie | `conversations`, `messages`, `tool_executions`, `user_preferences`. Owner-aware foreign keys keep messages and tool records associated with the right account. Unique turn IDs and action keys let the agent deduplicate retries. Memory starts disabled. |
| Evaluation | `evaluation_runs`, `evaluation_results`. One result per run, case and attempt, with optional usage measurements and sanitized evidence. Unmeasured metrics remain null. Operator ownership is optional for automated runs, and each case can reference its isolated subject account. |

The database layer provides constraints for the later HTTP services. The services must derive user identity from authentication, scope queries by that identity, use parameterized Drizzle queries and keep transactions short. For checkout, lock the user's cart and profile before working on the preview, validate the actual approval and current commerce policy, then consume the preview, create the order and lines, record the initial status and clear the cart in one transaction. Generate expiry and transition times on the server. For status changes, update the order and append its history in the same transaction. A valid challenge record represents a server-issued challenge. The human interface and application state must establish that the user approved it.

Catalogue content is untrusted. The importer uses an allowlist and drops restaurant descriptions from database writes. Treat retained text fields as display data and use validated structured fields for policy. Keep evaluator expectations in the offline dataset and write only sanitized evidence to evaluation and tool records.

The default integration suite uses a disposable in-process PostgreSQL database. It runs the SQL migrations, seed and validation without external credentials. The `--test` CLI sequence covers connection and migration behavior on the configured PostgreSQL service.
