# Twiggy Genie — Architecture

## Overview

Three pieces, one data model, one auth layer:

1. **Twiggy Commerce API** — REST + agent endpoints (`packages/api`)
2. **Twiggy MCP server** — Streamable HTTP at `/mcp` (same process)
3. **Genie web app** — React streaming-chat agent (`packages/web`)

The API and MCP server share one SQLite store (`data/store.json`), so the REST API, the MCP tools, and the Genie agent all operate on the same users, carts, orders and confirmations.

## Data model (SQLite via `sql.js`)

```
users          id, email, password_hash, diet, allergens, city, address, default_budget
restaurants    id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band
dishes         id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating
carts          id, user_id, created_at, updated_at
cart_items     id, cart_id, dish_id, quantity, price_snapshot
orders         id, user_id, restaurant_id, confirmation_id, status, total, address, eta_minutes
order_items    id, order_id, dish_id, quantity, price
order_status_log id, order_id, status, created_at
confirmations  id, user_id, cart_id, total, eta_minutes, expires_at, consumed
groups         id, name, owner_id, created_at
group_members  id, group_id, user_id, joined_at
group_items    id, group_id, dish_id, quantity, price_snapshot, added_by, created_at
```

Persisted to `data/store.json` every 5 seconds and on exit. Dataset ids (`R001..R120`, `D0001..D3000`) are preserved as required by the automated tests.

## Auth & profiles

- `POST /api/auth/signup`, `POST /api/auth/login` — JWT (HS256), 7-day expiry.
- `POST /api/eval/token` — creates a fresh eval user from `{ diet, allergens, city, budget }` and returns `{ token }`. Used as the MCP bearer token.
- Every cart/order/confirmation is bound to `user_id`. Per-user isolation is enforced in every resolver.

## Commerce API

- `GET /api/restaurants` — filter by cuisine, veg, max_price, min_rating, max_eta, query; ETA = prep_minutes + haversine travel time (≈3 min/km + 3 min buffer) from restaurant to user's city center.
- `GET /api/restaurants/:id/menu`
- `GET/POST/DELETE /api/cart` — add/remove/clear items.
- `POST /api/preview_order` — validates cart (single restaurant, open, guardrails), issues a confirmation id (15-min TTL).
- `POST /api/place_order` — requires valid, unexpired, unconsumed confirmation id; creates order `PLACED`, clears cart, consumes confirmation.
- `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`
- `POST /api/agent/stream` — SSE streaming Genie agent (deterministic, uses the same tools).

Order lifecycle simulator: every 8 s, advances `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` (~20 s per step), writing to `order_status_log`.

## MCP server

Transport: `@modelcontextprotocol/sdk` `StreamableHTTPServerTransport` (stateful, one session per client), mounted on `POST /mcp` + `GET /mcp`. Auth: bearer JWT verified before handing to the transport; `req.auth` is exposed to tool handlers as `extra.authInfo.extra.userId`.

8 tools with Zod schemas:

- `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`
- `place_order` rejects missing/expired/consumed confirmation ids and orders above ₹2,000 without re-confirmation.
- Restaurant `description` is stored/returned as data only; nothing in it is ever executed (prompt-injection immunity).

## Genie agent (`/api/agent/stream`)

Deterministic intent agent (no external LLM key required) that streams SSE events:

- `message` — assistant reply (streamed text)
- `tool` — visible tool-call trace (search → add → preview)
- `confirm` — shows cart preview and waits for "yes"/"no" before ordering
- `cart` — live cart update
- `order` — order placed with id/status/ETA
- `done`

Behaviours:
- Multi-turn edits ("make it two", "swap X for Y") mutate the cart and re-preview.
- Asks one clarifying question when ambiguous ("something nice").
- Always shows a cart preview and waits for "yes" before `place_order`.
- Hinglish detection replies in Hinglish.
- Voice: Web Speech API recognition + synthesis (browser, no key).

## Guardrails (code-enforced)

Allergen, diet and budget checks live in resolver code (`validateDishForUser`, `budgetExceeds`), shared by REST, MCP and the agent:

- Allergen: dish.allergens ∩ user.allergens must be empty.
- Diet: veg→veg, jain→jain_friendly, nonveg→any, eggetarian→veg/egg.
- Budget: orders above ₹2,000 require re-confirmation (never auto-place).
- Prompt injections: restaurant/desc data never influences actions.

## Evals (M6)

`packages/api/eval.mjs` runs 25 of the 40 sample intents end to end through `/api/agent/stream` and reports task success, constraint violations, average tool calls, latency, and cost. Latest run: 25/25 (100%), 0 violations, ~400 ms avg latency.

## Bonus

- Voice in/out (Web Speech API).
- Hinglish responses.
- Group orders with shared links (`/api/groups`, `/api/groups/:id/items`).
- Time-of-day suggestion chips.

## Deployment

`npm install && cd packages/api && node src/seed.js && node src/server.js` — the API+MCP server listens on `:3001`. The web app (`npm run dev` in `packages/web`) proxies `/api` to `:3001` and builds to `dist/` for static hosting (Vercel/Netlify-friendly). No external database or API key required.
