# Authentication and profiles

Set `APP_ORIGIN` to the browser-facing origin and put a randomly generated `SESSION_SECRET` of at least 32 characters in the ignored local environment file and the Vercel server environment. Use HTTPS for hosted origins. The secret keys the rate-limit identifiers. Judges only need this app's public evaluation endpoint and the bearer token it issues.

Apply the additive authentication migration to the intended development database with `npm.cmd run db:migrate`. For a dedicated test branch, use `npm.cmd run db:migrate -- --test`. See [DATABASE.md](DATABASE.md) for connection setup. Open `/signup`, create an account, edit the profile, sign out and sign in again to confirm that changes persist.

## Browser and REST flow

- Signup at `/signup` sends JSON to `POST /api/auth/signup`. It requires a name, email, password of at least 12 characters, city and diet. The server normalizes the email, hashes the password with Argon2id and creates the user, profile and session in one transaction. A new profile starts with an INR 400 budget. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- Login verifies the password and issues a fresh seven-day session. The browser holds the opaque token in an HttpOnly, SameSite=Lax cookie. Hosted HTTPS uses a Secure, host-only `__Host-twiggy_session` cookie. Loopback HTTP uses a separate development cookie. PostgreSQL stores the token digest, expiry and optional revocation time. Logout revokes the stored session and expires its cookie. [Next.js authentication guidance](https://nextjs.org/docs/app/guides/authentication)
- `/profile` and `GET /api/profile` require a valid session. `PATCH /api/profile` accepts validated changes for the authenticated user. Changing email requires the current password and revokes the account's other browser sessions. Provide both coordinates together or clear them together. REST accepts the budget in INR and PostgreSQL stores integer paise.
- Cookie-based writes require the exact configured `Origin`. JSON bodies are limited to 8 KiB. PostgreSQL counters limit signup to 10 per network, login to 60 per network, 30 per account and 8 per account/network pair, profile writes to 30 per user, and evaluation token requests to 120 per network, in 15-minute windows. Vercel uses its platform-provided client IP. Local development shares a bucket. Stored rate-limit keys use a server-side HMAC. [Vercel request headers](https://vercel.com/docs/headers/request-headers)

## Evaluation tokens and MCP

`POST /api/eval/token` accepts JSON with `diet`, `allergens`, `city` and `budget`. Successful responses are HTTP 200 and contain exactly `{"token":"<opaque bearer>"}`. Every accepted request creates a new evaluation user, profile and token in one transaction. Tokens expire after 24 hours. If omitted, budget defaults to INR 400. Supported diets are `veg`, `jain`, `eggetarian` and `nonveg`.

Twiggy uses these deterministic evaluation locations and an address label of the form “Simulator delivery point, Bengaluru.”

| City | Latitude | Longitude |
|---|---:|---:|
| Bengaluru | 12.9716 | 77.5946 |
| Mumbai | 19.0760 | 72.8777 |
| Delhi | 28.6139 | 77.2090 |
| Hyderabad | 17.3850 | 78.4867 |
| Chennai | 13.0827 | 80.2707 |
| Pune | 18.5204 | 73.8567 |

Configure an MCP SDK client or Inspector to use Streamable HTTP at `/mcp` with `Authorization: Bearer <token>`. The shared authentication module resolves session and bearer identities from digests at the server boundary. Bearer tokens and browser cookies use separate tables and credential scopes. See [COMMERCE.md](COMMERCE.md) for the authenticated MCP tools and approval flow.

`npm.cmd test` uses disposable in-process PostgreSQL for authentication and a real MCP SDK client on loopback. It requires no hosted database credentials. Keep tokens and responses that contain credentials out of terminal output and logs.
