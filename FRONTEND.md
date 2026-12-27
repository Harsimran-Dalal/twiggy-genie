# Phase 8.5 · Twiggy Genie storefront

## Run locally

Use Node 24 and the existing local database and authentication configuration. From Windows PowerShell run the following.

```powershell
Set-Location -LiteralPath 'D:\Twiggy Genie'
npm.cmd run dev -- --hostname localhost
```

Open http://localhost:3000. To test without inference, sign in with a Bengaluru vegetarian test account, set a delivery address and coordinates, and start a new conversation. Enter `Show menu for R001` or `Show dish D0001`. These requests use the same authenticated MCP connection as other Genie turns. Use a budget that covers the current price before increasing quantities. Confirm only after reviewing the server preview. Above ₹2,000 the existing additional confirmation still applies.

## Component map

- `src/app/layout.tsx`, `globals.css` and `experience.css` load local fonts and define the warm palette, focus styles, responsive layouts and motion settings. The shell supplies compact desktop navigation, account access and a mobile bottom bar.
- `src/components/genie/mascot.tsx` renders the static avatar first. Both the welcome and compact versions load the Three.js scene on visibility. `model.ts` builds a spline loft from the tail through the head, fluted hat, reflective glassy eyes, gold trim and a contoured serving bowl. The blink uniform moves curved eyelids over the eye reflections. `scene.ts` controls gestures, studio lighting, frame pacing and disposal. Shared geometry, a 1.6 pixel ratio cap and roughly 25 paints per second limit GPU work. Hidden tabs and offscreen scenes pause. Reduced motion and browsers without WebGL2 keep the local image.
- `src/lib/images/food-images.ts` maps known dish families to local images. Only the lookup key loses variant suffixes. A missing mapping returns the Genie image. See [credits](IMAGE_CREDITS.md).
- `src/lib/commerce/showcase.ts` supplies open menus for the guest city, or the existing profile-filtered commerce search for signed-in users. Picks rank restaurants by rating, cuisine preferences and time in India, then choose distinct dish families. The browser applies additional filters to eligible results only.
- `src/components/food/` contains the photo components, horizontal rails, restaurant cards, filters, dish dialog and add controls. The menu uses the commerce API. Chat actions go through Genie and MCP. The menu never groups separate IDs. Currency, validation and final totals stay under server control.
- `src/components/storefront/hero.tsx` and the floating assistant hand off an editable draft in session storage. The draft is removed when Genie reads it. It never submits itself. A draft for a dish selected before login can become unavailable under the signed-in user's restrictions.
- `src/components/chat/chat.tsx` renders structured recommendations, a collapsible tool timeline, the composer and approval controls. A stopped stream can have already committed a mutation. Check the refreshed cart or order history before retrying.
- New recommendation turns store only their displayed dish IDs alongside the existing JSON metrics. Reopening a conversation resolves those IDs against the current eligible catalogue. Historical messages without saved IDs retain text. The provider receives role and text. No schema migration or change to the eight public MCP tool names is required.
- The checkout, cart and order components reuse the existing preview and live updates. Celebration is tied to successful placement. A session marker is consumed once on navigation from checkout.

## Genie motion

A session storage flag gates the introduction on the first visible large mascot in the tab. It holds no account details. A click or keyboard activation reopens the greeting with sparkles. The first name comes from the signed-in profile. Pointer motion is local to the character. Draft text stays in the composer and only the listening state reaches the renderer.

A live tool trace for menu or search selects the thoughtful search pose. Structured recommendations trigger presentation. The celebration requires a placed order with a successful placement event, or the one-time checkout success marker. The compact scene stops after settling and wakes when its state changes. The static fallback and brand avatar share the locally rendered WebP. Reduced motion can be toggled while the page is open.

For a manual check, open a new tab with a fresh session, visit the home page, hover near Genie's eyes, then activate the wave button. Type a request and compare the expression. In a new conversation try the menu command above and review the cards. Enable reduced motion and check that the same character appears without a canvas.

## Verification notes

Tests in `tests/unit/food-images.test.ts` check local photo coverage over the entire dataset and reject unknown paths. The storefront browser tests exercise keyboard access, axe audits, mobile ordering and history. Use the disposable database procedure in the repository testing documentation for integration runs. Keep screenshots containing account information local.
