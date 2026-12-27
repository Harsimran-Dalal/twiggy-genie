# Phase 9 bonus features

## Hinglish and voice

Genie recognizes common Romanized Hindi requests for budgets, peanut exclusions, quantity changes, lower spice, approval and cancellation. The parser normalizes those requests before the existing conversation and MCP rules run. For example, `300 ke andar` sets a strict upper limit and `moongfali bilkul nahi` excludes peanuts. `Bhai do kar do` changes a single cart line and asks for clarification if more than one line could change. A lower-spice request searches dishes rated up to 2 out of 5 and carries that limit through the relevant cart checks.

The dataset lacks ingredient-level onion and garlic information. Genie records such an exclusion in the conversation and pauses recommendations and checkout until the user explicitly clears it. Jain remains a distinct catalogue classification. The additional checkout confirmation for orders above ₹2,000 still applies.

Voice input offers English (India) and Hindi (India) through the browser's Web Speech APIs. Microphone permission and availability depend on the browser. The microphone fills an editable composer. A submitted dictation is marked as voice and cannot confirm a preview. Approval requires clicking the displayed confirmation or clearing the transcript and typing an explicit response. Reading a reply aloud is opt-in, with a stop control. Browser speech engines can rely on their platform speech service. There is no additional speech provider configured in Twiggy Genie.

## Delivered-order memory and local meal times

The authenticated account's 30 most recent delivered orders supply the dish and restaurant frequencies, cuisine history, median spend, and quantity-weighted spice preference. It is computed from persisted orders when needed. Cancelled and unfinished orders do not contribute. Learned values rank eligible dishes and never raise the profile budget or relax safety filters.

“Order my usual” selects the most frequent historical basket, using the most recently placed delivered basket in a frequency tie. Genie checks today's eligible menu through MCP and lets the user choose which available items to add. The user still previews and confirms checkout separately. The preferences page summarizes the learned spend, cuisines, and spice level.

The home page and new chat calculate breakfast, lunch, snack and dinner windows using the Asia/Kolkata time zone. Eligible recommendations are ranked using the time window, saved cuisines, order history and real catalogue metadata.

## Live chat tracking

After placement or an explicit tracking request, chat shows a status timeline and an arrival estimate alongside its link to the detail page. It subscribes to the same authenticated order stream as the detail page. The server bounds each connection, issues a reconnect event, and persists simulator transitions. The browser uses polling when streaming fails and closes the connection at a terminal status or when leaving the chat.

## Feature gate

Group ordering remains deferred. The mandatory M6 gate requires a reproducible live provider-and-MCP evaluation on the supplied intents. The repository does not contain passing evidence for that run. Integration and browser tests do not substitute for that competition evidence.
