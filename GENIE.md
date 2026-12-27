# Genie conversational ordering

Open `/genie` from **Chat with Genie** on the home page. Sign in and save a delivery address and coordinates in your profile. Apply the pending migration before starting the application. The catalogue should already be seeded from Phase 2.

New accounts land on `/onboarding`. Enter a simulator address and coordinates or use the city-center option. The storefront links to restaurant discovery at `/discover`, the editable cart at `/cart`, order history at `/orders`, and food preferences at `/preferences`.

The workspace shows the live cart alongside chat on wide screens. Open the bag button for the cart drawer on smaller screens. Cart quantities edited from chat go through Genie and MCP. The standalone cart and restaurant menus use the authenticated commerce API. “Order my usual” displays your latest order eligible for reuse. Choose individual dishes to re-add at current prices and go through the normal checkout approval. Voice input uses the browser’s speech recognition where available and fills the composer for review before sending.

```powershell
Set-Location -LiteralPath 'D:\Twiggy Genie'
npm.cmd run db:migrate
npm.cmd run dev -- --hostname localhost
```

Open `http://localhost:3000/genie`. Set `APP_ORIGIN=http://localhost:3000` for this command. For Vercel, use the site's reachable HTTPS origin. Genie uses it as the destination for its server-to-server MCP requests.

## Verify a conversation

- Sign in with a Bengaluru vegetarian profile and a default budget of at least ₹686. With suitable delivery coordinates, try “Find something spicy under 300, vegetarian, no peanuts and delivered within 30 minutes.” Genie keeps those restrictions for subsequent turns.
- Select **New chat** and try “Something nice” and “Make it two” with an empty cart. Each asks one question. Try “Add D0001,” “Make it two,” and “What's my total?” The known catalogue item totals ₹686 at quantity two when eligible.
- Say “Yes, place the order” or “Checkout” to display a quote. Review the quote and click **Approve order**, or send “Yes, place the order” as a separate message. Above ₹2,000, the second preview presents **Approve higher total**. After placement, try “Where is my order?” and “Cancel it” while cancellation is still available.
- To test a less spicy swap with the original Bengaluru catalogue and a fresh eligible cart, add `D0466` and ask “Swap the paneer for something less spicy.” To check diet tightening, add `D0001` with a vegetarian profile and say “Actually make it Jain” before checkout.

## Architecture

The Next.js Node route authenticates the website session, checks the exact browser origin and applies a 30-turn per user rate limit in a 15-minute window. Each conversation stores a bounded recent history, restrictions, current state and last tracked order. A lease admits one active turn per conversation and a unique client turn ID rejects duplicate submissions. A journal reserves each MCP action before dispatch. A transport failure after dispatch can leave the outcome uncertain, so inspect the current cart or order before repeating an action.

Every commercial operation goes over real Streamable HTTP to `/mcp`. The chat route issues a 75-second bearer scoped to the signed-in user and revokes it when the turn ends. The official MCP client initializes, discovers tools through `tools/list`, and validates structured results. The database store used by the chat handles owned conversation records and action journaling. Shared MCP services handle catalogue access, carts, checkout, ownership, eligibility and totals.

Gemini is primary through `@ai-sdk/google` and `gemini-3.1-flash-lite`. OpenRouter is the single fallback through `@openrouter/ai-sdk-provider` and `openrouter/free`. Configure both keys server-side. Use a Gemini project with its free tier enabled and billing disabled if you need a strict no-charge guarantee. Gemini quota limits, transient HTTP failures, network outages and timeouts before visible provider output or tool execution can trigger one fallback. Authentication and configuration errors stop the turn. The SDK retry count is zero, each attempt is bounded to 14 seconds, and a turn allows at most 12 MCP calls with seven seconds per tool request. The route gives its work a 46-second deadline. Token usage and timing are saved per provider attempt when reported. Usage fields stay null when a provider supplies no such data. [Vercel AI SDK streaming reference](https://ai-sdk.dev/docs/reference/ai-sdk-core/stream-text), [OpenRouter free router](https://openrouter.ai/docs/cookbook/get-started/free-models-router-playground)

The model can call the discovered search, menu and view-cart tools. Genie combines those calls with retained user constraints and renders recommendations from validated tool results as they arrive. It sends the model structured food fields with restaurant descriptions and arbitrary catalogue metadata omitted. Raw provider prose can only become a bounded clarification question. The server interprets explicit cart edits, checkout, tracking and cancellation. Chat traces contain tool names, timings and the outcome code. Order confirmation handles, provider reasoning, credentials and provider error bodies stay server-side.

## Streaming and approvals

Send a session-authenticated JSON request to `POST /api/chat` with UUIDs `conversation_id` and `turn_id`, a `message`, and optionally the `approval_id` of the rendered preview. Reuse the conversation ID for follow-ups and generate a new turn ID for each submission. A fresh conversation ID starts a new transcript. The signed-in user's existing cart is shared across their transcripts, checkout and Genie.

The response uses Server-Sent Events with a JSON event object in each matching `event:` frame’s `data:` field. Events are `tool_start`, `tool_result`, `text_delta`, `cart_update`, `recommendations`, `repeat_order`, `preview`, `order_status`, `error` and `done`. Recommendation events contain only card data projected from eligible MCP results. Errors detected before streaming use the standard JSON API error format.

States are `IDLE`, `CLARIFYING`, `SEARCHING`, `CART_READY`, `AWAITING_CONFIRMATION`, `AWAITING_HIGH_VALUE_CONFIRMATION` and `ORDER_PLACED`. A `preview` event contains a safe quote and a public approval reference. The actual MCP confirmation handles are sealed in storage, bound to the owner, conversation and reference. The route validates the reference, expiry and separate affirmative message, then consumes the chat reference before contacting MCP. For high-value orders, the first approval returns a second challenge with a fresh reference. Any intervening non-approval invalidates the pending chat reference. Reloaded transcripts retain messages. Start checkout again after reloading to get an actionable preview.

## Testing

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

The deterministic suite uses mocked inference adapters and a real MCP SDK client and loopback Streamable HTTP handler, backed by a migrated disposable database. The browser test runs against the production build with a seeded disposable PostgreSQL instance, `APP_ORIGIN=http://127.0.0.1:4317` and `TWIGGY_RUN_CHECKOUT_E2E=1`.

For a separate live inference smoke test, configure both free-tier provider keys in the local server environment and explicitly opt in.

```powershell
$env:TWIGGY_RUN_LIVE_AI = '1'
npm.cmd test -- tests/integration/genie-provider-live.test.ts
Remove-Item Env:TWIGGY_RUN_LIVE_AI
```

## Recommendations, voice and preferences

Recommendation cards keep the exact dish ID in their structured actions. Details show the existing catalogue facts. Comparisons use a fresh eligible search with the selected dish as a reference. Reopening a conversation resolves saved dish IDs against the current eligible catalogue.

Genie recognizes common Hinglish budget, quantity, allergy and checkout requests. An onion or garlic exclusion requires clarification because the catalogue lacks enough ingredient detail to verify it. Jain classification remains separate. The browser microphone fills an editable draft. Dictation does not approve checkout, and reading replies aloud is opt-in.

Delivered orders inform preferred dishes, cuisines, spend and spice. The current profile and safety rules still govern recommendations and checkout. Suggestions use Asia/Kolkata meal times. Chat uses the authenticated order stream with polling fallback. Group ordering remains deferred.
