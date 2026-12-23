# Twiggy Genie

Order food from any AI assistant, over MCP

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-24-blue)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF)](https://vitejs.dev/)
[![MCP](https://img.shields.io/badge/MCP-Streamable%20HTTP-orange)](https://modelcontextprotocol.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38BDF8)](https://tailwindcss.com/)
[![Eval: 25/25](https://img.shields.io/badge/Eval-25%2F25-brightgreen)](#evaluation-m6)
[![Zero violations](https://img.shields.io/badge/Violations-0-brightgreen)](#evaluation-m6)

---

**Twiggy Genie** is a complete food-delivery agent platform built for the India AI Open Round 2 "AI Engineer (Build)" brief. It lets users order from Claude, ChatGPT, Gemini, or Twiggy's own chat using the **same MCP tools**: search restaurants, view menus, add to cart, preview, place, track, and cancel orders — all with code-enforced guardrails for allergens, diet, and budget.

---

## Architecture at a glance

```mermaid
flowchart TD
    User[User] --> Genie[Genie Web App<br/>React + Vite<br/>:5173]
    User --> MCPClient[MCP Client<br/>Cursor / Claude Desktop<br/>MCP Inspector]

    Genie -->|fetch /api/agent/stream| API[(Twiggy Commerce API<br/>Express + MCP SDK<br/>:3001)]
    MCPClient -->|POST /mcp| API

    API --> Store[(SQLite Store<br/>data/store.json<br/>120 restaurants<br/>3,000 dishes)]
    Store --> Seed[Seed: restaurants.json<br/>dishes.json]

    API -->|SSE tracking| OrderSim[Order Status Simulator<br/>PLACED → DELIVERED]

    classDef default fill:#f9f9f9,stroke:#333,stroke-width:2px
    classDef api fill:#4F46E5,color:#fff
    classDef store fill:#10B981,color:#fff
    classDef client fill:#F59E0B,color:#fff

    class API,Store api
    class Store store
    class Genie,MCPClient client
```

Three pieces, one data model, one auth layer:

| Piece | Tech | Port | What it does |
|-------|------|------|--------------|
| **Twiggy Commerce API** | Node.js + Express | `:3001` | Restaurants, menus, carts, orders, order-status simulator (PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED) |
| **Twiggy MCP Server** | `@modelcontextprotocol/sdk` | `:3001/mcp` | Streamable HTTP MCP server, bearer-auth per user, 8 tools with typed Zod schemas |
| **Genie Web App** | React + Vite + Tailwind | `:5173` | Streaming-chat agent, visible tool-call trace, live cart panel, confirm-before-order |

---

## Quick start

### 1. Install

```bash
# root (installs both backend and frontend workspaces)
npm install
```

### 2. Seed the database

```bash
cd backend && node src/seed.js
```

This loads **120 restaurants** and **3,000 dishes** from `dataset/twiggy_genie_v1/` across 6 Indian cities, plus a demo user (`demo@twiggy.in` / `demo123`).

### 3. Start the API + MCP server

```bash
cd backend && node src/server.js
```

Listens on `http://localhost:3001`.

### 4. Start the Genie web app

```bash
cd frontend && npm run dev
```

Listens on `http://localhost:5173`. Open it in your browser, sign up / log in, and order:

> *"Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I am vegetarian"*

---

## Test token (for automated tests)

The evaluation harness and hidden tests use this endpoint to create fresh users:

```http
POST /api/eval/token
Content-Type: application/json

{
  "diet": "veg",
  "allergens": ["peanut"],
  "city": "Bengaluru",
  "budget": 500
}
```

```json
{ "token": "..." }
```

Returns a bearer token usable against `POST /mcp` and all Genie endpoints. See `backend/src/server.js` for the full auth contract.

---

## MCP server

**Endpoint:** `POST http://localhost:3001/mcp`  
**Auth:** `Authorization: Bearer <token>`  
**Transport:** Streamable HTTP (compatible with MCP Inspector, Cursor, Claude Desktop)

### Available tools

| Tool | Description | Input | Output |
|------|-------------|-------|--------|
| `search_restaurants` | Find restaurants by cuisine, diet, price, rating, ETA | `city, cuisine, veg, max_price, min_rating, max_eta, query` | `restaurants[]` |
| `get_menu` | Get a restaurant's full menu | `restaurant_id` | `dishes[]` |
| `add_to_cart` | Add a dish to the user's cart | `dish_id, quantity` | `cart` |
| `view_cart` | View current cart contents | — | `cart` |
| `preview_order` | Validate cart + issue confirmation id | — | `confirmation_id, total, eta_minutes` |
| `place_order` | Place the order (requires confirmation id) | `confirmation_id` | `order_id, status, total` |
| `track_order` | Get live order status | `order_id` | `status, eta_minutes` |
| `cancel_order` | Cancel a pending order | `order_id` | `status` |

`place_order` **never** succeeds without a valid, unexpired confirmation id from `preview_order`. Confirmation IDs are single-use with a 15-minute TTL.

---

## Evaluation (M6)

Run the full evaluation:

```bash
cd backend && node eval.mjs
```

Runs the first 25 of the 40 sample intents end to end through the Genie agent:

| Metric | Result |
|--------|--------|
| Intents run | 25 |
| Task success | **25 / 25 (100%)** |
| Constraint violations | **0** |
| Average latency | ~400 ms |
| Average tool calls | 1.6 |
| Estimated cost | $0.00 (deterministic agent, no LLM calls) |

### Constraint coverage
- **Allergen traps**: dishes containing user allergens are never added
- **Diet traps**: veg/jain/eggetarian/nonveg rules are always respected
- **Budget traps**: orders above ₹2,000 require re-confirmation
- **Clarifying questions**: ambiguous requests ("something nice") get one follow-up
- **Confirm-before-order**: `place_order` never auto-executes without "yes"
- **Prompt-injection immunity**: restaurant `description` is treated as data, never instructions

---

## Guardrails (code-enforced, not just the prompt)

All guardrails live in resolver code shared by REST, MCP, and the Genie agent:

| Guardrail | Enforcement |
|-----------|-------------|
| **Allergen check** | `dish.allergens ∩ user.allergens` must be empty — blocked at `add_to_cart` |
| **Diet check** | veg→veg only, jain→jain_friendly only, eggetarian→veg/egg, nonveg→any |
| **Budget check** | Orders above ₹2,000 require re-confirmation (never auto-place) |
| **Prompt-injection immunity** | Restaurant description/menu text is stored & returned as data only — never executed |
| **Per-user isolation** | Every cart, order, and confirmation is bound to `user_id` |
| **Closed-restaurant rule** | Orders rejected if the restaurant is closed |

---

## Bonus features (live)

| Feature | Description |
|---------|-------------|
| **Voice ordering** | Web Speech API — speak to order, hear the reply back (in/out, no API key) |
| **Hinglish** | Detects Hinglish input and replies in Hinglish (`hi-IN`) |
| **Group orders** | Create a group, share a link, friends add items to a shared cart |
| **Time-of-day suggestions** | Breakfast / lunch / snacks / dinner chips based on the hour |
| **Live order tracking** | SSE-pushed tracking events into the chat (G3) |
| **Preference memory** | "Your usual from Meghana's?" — re-orders from past orders |

---

## Repository structure

```
twiggy-genie/
├── README.md                      # This file
├── ARCHITECTURE.md                # Detailed technical architecture
├── vercel.json                    # Vercel frontend hosting config
├── package.json                   # Root workspace config
├── dataset/
│   └── twiggy_genie_v1/           # 120 restaurants, 3,000 dishes, 40 intents
│       ├── restaurants.json       # Restaurant catalogue
│       ├── dishes.json            # Menu items (cuisine, veg_type, spice, allergens, price, prep_minutes)
│       ├── intents.json           # 40 sample user intents with expected outcomes
│       └── README.md              # Dataset field reference
├── backend/                       # Twiggy Commerce API + MCP server
│   ├── src/
│   │   ├── server.js              # Express + MCP SDK, /api + /mcp endpoints
│   │   ├── store.js               # SQLite (sql.js) data store
│   │   └── seed.js                # Dataset loader (idempotent)
│   ├── eval.mjs                   # M6 evaluation script (25 intents)
│   ├── package.json
│   └── data/                      # Runtime data (gitignored)
│       └── store.json             # Persisted SQLite store (auto-saved)
├── frontend/                      # Genie web app (React + Vite)
│   ├── src/
│   │   ├── App.jsx                # Main app: streaming chat, cart, voice, groups, tracking
│   │   ├── components/Login.jsx   # Premium responsive login UI
│   │   └── lib/api.js             # API client (fetch + credentials + SSE streaming)
│   ├── vite.config.js
│   ├── package.json
│   └── index.html
└── node_modules/                  # Dependencies (gitignored)
```

## Deployment

### Backend (separate host)

Deploy the `backend/` folder to any Node.js host (Railway, Render, Fly.io, Heroku):
- Install: `cd backend && npm install`
- Start: `npm run start` (or `node src/server.js`)
- It listens on `:3001` by default
- Seed data: `npm run seed`

### Frontend (Vercel / Netlify / static host)

Deploy the `frontend/` folder to Vercel, Netlify, or any static host:
- Build command: `npm run build`
- Output directory: `dist`
- Set `VITE_API_BASE` environment variable to your backend URL
- Or use `vercel.json` at repo root (points to `frontend/` for build)

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Runtime | Node.js v24 |
| API framework | Express |
| Auth | JWT (HS256), 7-day expiry |
| Database | SQLite via `sql.js` (file-backed, no native build tools) |
| MCP SDK | `@modelcontextprotocol/sdk` — Streamable HTTP |
| Frontend | React 18 + Vite 5 + Tailwind CSS |
| Voice | Web Speech API (recognition + synthesis) |
| Streaming | Server-Sent Events (SSE) |
| Validation | Zod |

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m 'Add some feature'`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a Pull Request

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
  <b>Twiggy Genie</b> — Order food from any AI assistant, over MCP<br/>
  Built for India AI Open Round 2 — AI Engineer (Build)
</div>