<div align="center">

<img src="public/favicon.svg" alt="The Right Target logo" width="96" height="96" />

# The Right Target

### Smart deal radar and price-history tracker for PC hardware and gaming gear

A private, single-owner web app that watches twenty-three trusted Brazilian stores,<br />
confirms every price twice, keeps a per-store price history and pings Telegram<br />
the moment a product reaches its target price.

<br />

![React](https://img.shields.io/badge/React_19-0F1115?style=for-the-badge&logo=react&logoColor=38BDF8)
![TypeScript](https://img.shields.io/badge/TypeScript-0F1115?style=for-the-badge&logo=typescript&logoColor=38BDF8)
![TanStack Start](https://img.shields.io/badge/TanStack_Start-0F1115?style=for-the-badge&logo=reactquery&logoColor=10B981)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-0F1115?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)
![Vite](https://img.shields.io/badge/Vite_8-0F1115?style=for-the-badge&logo=vite&logoColor=10B981)

![PostgreSQL](https://img.shields.io/badge/PostgreSQL-0F1115?style=for-the-badge&logo=postgresql&logoColor=38BDF8)
![Supabase](https://img.shields.io/badge/Supabase-0F1115?style=for-the-badge&logo=supabase&logoColor=10B981)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-0F1115?style=for-the-badge&logo=cloudflareworkers&logoColor=F38020)
![Vitest](https://img.shields.io/badge/Vitest-0F1115?style=for-the-badge&logo=vitest&logoColor=10B981)
![n8n](https://img.shields.io/badge/n8n-0F1115?style=for-the-badge&logo=n8n&logoColor=EA4B71)
![Telegram](https://img.shields.io/badge/Telegram-0F1115?style=for-the-badge&logo=telegram&logoColor=38BDF8)

<br />

[Overview](#-overview) •
[Features](#-features) •
[Tech Stack](#-tech-stack) •
[Architecture](#-architecture) •
[Getting Started](#-getting-started) •
[Testing](#-testing)

</div>

<br />

---

## 📌 Overview

**The Right Target** (shown in the interface as *Monitoramento Personalizado*) is a personal price monitor. You add a product by name or by pasting a store link, set a target price, and the app takes over:

1. It searches every approved store **independently**, so one store's search ranking can never hide another.
2. It reads the real product page, keeps only listings that are **the exact product, in stock, from an approved seller**.
3. It reads each offer **twice** and stores a price only when both readings agree.
4. It records one history point **per store, per check**, and draws one line per store on the chart.
5. It sends a **Telegram alert** when the price reaches the target, and again only if it drops further.

> [!NOTE]
> The interface is written in Brazilian Portuguese and prices are in BRL. The codebase, comments and this documentation are in English.

<br />

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🎯 Monitoring
- Add a product by **name** or by **store link**
- Target price, urgency flag and category per product
- Cheapest store always on the card, promotion or not
- Lowest current price **of every store** listed on each card
- Manual refresh plus a **daily sync at 12:00 (Brasília time)**

</td>
<td width="50%" valign="top">

### 📈 Price history
- One data point per store per check
- Mini area chart of the best price on each card
- Full history modal with **one line per store**
- Change note derived from history: unchanged, rose, dropped
- No fabricated points or discounts, ever

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🛡️ Validation
- Double reading before any price is saved
- Negative-keyword dictionary, global and per category
- **35% price floor** against false positives
- Stock checks and seller rules for marketplaces
- Offer links restricted to an allow-list, in code and in the database

</td>
<td width="50%" valign="top">

### 🤖 Smart extras
- **AI equivalent-listing finder**: same product vs. similar-but-different versions across stores
- **Telegram alerts** through an n8n webhook, with a global pause and a test button
- Hand-drawn style **SVG illustrations** for products without a store photo
- Dark, focused interface

</td>
</tr>
</table>

<br />

## 🏬 Supported Stores

| Store | How prices are read | Special rule |
| :--- | :--- | :--- |
| **KaBuM!** | Store search + product page data | Widened search variants (free to read) |
| **Pichau** | Store search (price and stock) | Pix price when offered |
| **TerabyteShop** | Store search, in-stock links only | — |
| **Amazon BR** | Product page markup | Prefers offers sold by Amazon itself |
| **AliExpress** | Its own search page (BRL) | Marcas+ or Choice badge, or rating ≥ 4.6 with 100+ sales |
| **Magalu** | Structured product data | Only when sold and delivered by Magalu |
| **Gigantec** | Microdata | — |
| **Patoloco** | Microdata + Pix price | — |
| **WAZ** | Structured aggregate offer | — |
| **Guerra Digital** | Storefront variant data | — |
| **Inpower** | Structured data | Stock from the `IsPurchasable` flag |
| **FGTEC** | OpenGraph price | — |
| **GK InfoStore** | Web search | Accepted; product pages rarely indexed |
| **Shopee** | Affiliate Open API | Needs `SHOPEE_APP_ID` / `SHOPEE_APP_SECRET` |
| **Mercado Livre** | Web search | Public pages are gated; awaiting official access |

<br />

## 🧰 Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Language** | TypeScript (strict) |
| **Framework** | [TanStack Start](https://tanstack.com/start) v1 with TanStack Router (file-based routing, server functions, server routes) |
| **UI** | React 19, Tailwind CSS 4, Radix UI primitives, lucide-react icons |
| **Data fetching** | TanStack Query 5 |
| **Charts** | Recharts |
| **Validation** | Zod 4 |
| **Database** | PostgreSQL with Row Level Security (Lovable Cloud, Supabase-compatible) |
| **Auth** | Supabase Auth, e-mail and password, single exclusive owner |
| **Search** | [Serper](https://serper.dev) (Google Search API) |
| **Page reading** | Native `fetch` + [Firecrawl](https://firecrawl.dev) fallback |
| **AI** | Lovable AI Gateway SDK (`@lovable.dev/ai-gateway`) with strict JSON-schema output |
| **Alerts** | n8n webhook → Telegram |
| **Runtime** | Cloudflare Workers (workerd) |
| **Build** | Vite 8 |
| **Tests** | Vitest 4, Testing Library, jsdom |
| **Tooling** | Bun, ESLint 9, Prettier 3 |

<br />

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        UI["Dashboard<br/>React + TanStack Query"]
    end

    subgraph Server["Server (Cloudflare Workers)"]
        FN["Server functions<br/>monitor.functions.ts"]
        CRON["POST /api/public/sync-prices<br/>authenticated daily job"]
        ENGINE["Price engine<br/>prices.server.ts"]
        RULES["Pure rules<br/>monitor.ts"]
        AI["Equivalents<br/>equivalents.server.ts"]
        ALERT["Alerts<br/>alerts.server.ts"]
    end

    subgraph External["External services"]
        SERPER["Serper"]
        FIRE["Firecrawl"]
        STORES["Store pages & APIs"]
        GATEWAY["AI Gateway"]
        N8N["n8n → Telegram"]
    end

    DB[("PostgreSQL + RLS")]

    UI --> FN
    FN --> ENGINE
    FN --> AI
    CRON --> ENGINE
    ENGINE --> RULES
    ENGINE --> SERPER
    ENGINE --> FIRE
    ENGINE --> STORES
    ENGINE --> DB
    ENGINE --> ALERT
    AI --> GATEWAY
    ALERT --> N8N
    FN --> DB
```

### The sync pipeline

```text
 product
    │
    ▼
 ┌───────────────────┐   one query per store, in parallel behind a connection gate
 │ 1. Find candidates │   store search pages · Serper · AliExpress search · Shopee API
 └─────────┬─────────┘
           ▼
 ┌───────────────────┐   structured data, markup or store-specific extractor
 │ 2. Read the offer  │   stock check · seller rule · approved URL only
 └─────────┬─────────┘
           ▼
 ┌───────────────────┐   matchesProduct · isValidProductTitle · passesPriceFloor
 │ 3. Validate        │
 └─────────┬─────────┘
           ▼
 ┌───────────────────┐   confirmTwice: two separate readings must agree
 │ 4. Confirm twice   │
 └─────────┬─────────┘
           ▼
 ┌───────────────────┐   product_offers · one price_history point per store
 │ 5. Store           │
 └─────────┬─────────┘
           ▼
 ┌───────────────────┐   shouldAlert → n8n webhook → Telegram
 │ 6. Alert           │   last_alert_price saved only after the webhook accepts
 └───────────────────┘
```

### Design principles

| Principle | How it is enforced |
| :--- | :--- |
| **Never invent data** | Prices come only from confirmed readings; the AI model labels listings by index, so links, stores and prices never come from model output. |
| **No store is favoured** | Each store is searched on its own and results are merged in a fixed store order, independent of timing. |
| **Private by default** | A client gate, an owner check in every server function and Row Level Security on every table. |
| **Rules are testable** | All matching, filtering and alert decisions are pure functions in `monitor.ts`. |
| **Secrets stay on the server** | External services are called only from `*.server.ts` modules. |

<br />

## 🗄️ Data Model

| Table | Purpose |
| :--- | :--- |
| `monitored_products` | Product name, category, target price, urgency, direct links, current best offer, `last_alert_price` |
| `product_offers` | Current confirmed offers for each product, one row per listing |
| `price_history` | One point per store per check; the source for every chart |
| `alert_settings` | Global switch for Telegram alerts |

Two database functions, `allowed_store` and `allowed_offer_url`, mirror the store allow-list in code, so a link outside the approved domains is rejected even at the database level.

<br />

## 📁 Project Structure

```text
the-right-target/
├── drizzle/                     # Database schema and migration history
├── public/                      # Favicon and static files
├── src/
│   ├── components/
│   │   ├── brand.tsx            # Radar logo
│   │   ├── dashboard.tsx        # Product cards, filters, modals
│   │   ├── login.tsx            # Exclusive sign-in screen
│   │   ├── price-chart.tsx      # Mini and full per-store charts
│   │   ├── product-art.tsx      # SVG illustrations per product kind
│   │   └── ui/                  # Shared interface primitives
│   ├── integrations/supabase/   # Database clients, auth middleware, cron auth
│   ├── lib/
│   │   ├── monitor.ts           # Pure rules: matching, filters, history, alerts
│   │   ├── monitor.functions.ts # Server functions called by the interface
│   │   ├── prices.server.ts     # Search, extraction and sync engine
│   │   ├── shopee.server.ts     # Shopee affiliate Open API client
│   │   ├── equivalents.server.ts# AI equivalent-listing finder
│   │   └── alerts.server.ts     # n8n / Telegram alerts
│   ├── routes/
│   │   ├── index.tsx            # Sign-in at /
│   │   ├── auth.tsx             # Sign-in at /auth
│   │   ├── _authenticated/      # Private area (dashboard)
│   │   └── api/public/          # Authenticated daily sync endpoint
│   ├── test/                    # Vitest suites
│   └── styles.css               # Design tokens and theme
├── AGENTS.md                    # Architecture decisions
└── package.json
```

<br />

## 🚀 Getting Started

### Prerequisites

- [Bun](https://bun.sh) 1.x (or Node.js 20+)
- A PostgreSQL backend compatible with Supabase (database + auth)
- A [Serper](https://serper.dev) key and a [Firecrawl](https://firecrawl.dev) key

### Installation

```bash
git clone https://github.com/ataidekaroline/the-right-target.git
cd the-right-target
bun install
bun run dev
```

The app starts on `http://localhost:8080`.

### Environment variables

| Variable | Required | Description |
| :--- | :---: | :--- |
| `SUPABASE_URL` / `VITE_SUPABASE_URL` | ✅ | Backend URL |
| `SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_PUBLISHABLE_KEY` | ✅ | Publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Server-only key used by the daily sync |
| `LOVABLE_API_KEY` | ✅ | Connector and AI gateway key |
| `UDC_SERPER_API_KEY` | ✅ | Serper connection key |
| `FIRECRAWL_API_KEY` | ✅ | Firecrawl connection key |
| `LOVABLE_CRON_SECRET` | ✅ | Authenticates the daily sync request |
| `ALERT_WEBHOOK_URL` | ⬜ | n8n webhook that forwards alerts to Telegram |
| `SHOPEE_APP_ID` / `SHOPEE_APP_SECRET` | ⬜ | Shopee affiliate Open API credentials |

> [!IMPORTANT]
> This public copy is sanitized: the owner e-mail is replaced by `owner@example.com` and the backend project id by `your-project-id`. Replace both with your own values (in `src/routes/_authenticated/route.tsx`, `src/lib/monitor.functions.ts`, `src/components/login.tsx`, the database policies and `supabase/config.toml`) before running the app.

> [!WARNING]
> Never commit private keys. Only the publishable values belong in `.env`; everything else is a server-side secret.

### Scripts

| Command | What it does |
| :--- | :--- |
| `bun run dev` | Start the development server |
| `bun run build` | Production build |
| `bun run test` | Run the test suite once |
| `bun run test:watch` | Run tests in watch mode |
| `bun run lint` | Lint the project |
| `bun run format` | Format with Prettier |

<br />

## 🔔 Telegram Alerts

Alerts leave the app through a single n8n webhook, which forwards them to Telegram.

| Rule | Behaviour |
| :--- | :--- |
| **First alert** | Sent when a confirmed price reaches the target |
| **Repeat** | Sent again only if the price drops below the last alerted price |
| **Target edited** | The alert memory is reset |
| **Webhook failure** | The alert is retried on the next sync |
| **Global pause** | One switch in the dashboard silences every alert |

<br />

## 🧪 Testing

The rules that decide what the app accepts, stores and alerts on are covered by Vitest suites in `src/test/`.

```bash
bun run test
```

| Suite | Covers |
| :--- | :--- |
| `monitor-rules` | Product matching and ordering |
| `title-validation` | Negative keywords and the 35% price floor |
| `price-extraction` | Structured-data and store-specific extractors |
| `store-collection` / `store-coverage` | Per-store search, stock and history series |
| `trusted-stores` | Allow-list, seller rules and markup extraction |
| `aliexpress-and-verification` | AliExpress trust rule and double confirmation |
| `shopee` | Open API signature and offer parsing |
| `equivalents` | Mapping AI verdicts back to real listings |
| `alerts-and-memory` | Alert decisions and RAM-specific rules |
| `app-routing` | Sign-in and private-area routing |

<br />

## 🔐 Security

- **Single owner.** No public sign-up and no password recovery.
- **Three layers of access control.** Client route gate, owner validation in every server function, Row Level Security on every table.
- **Allow-listed links.** Offer URLs outside the approved store domains are rejected in code and by the database.
- **Authenticated automation.** The daily sync endpoint verifies its caller before doing any work.
- **Server-only integrations.** Search, page reading, AI and alert credentials never reach the browser.

<br />

---

<div align="center">

Built with [Lovable](https://lovable.dev) · React · TanStack Start · PostgreSQL

**The Right Target** — hit the price you are aiming for.

</div>
