# Crypto Alpha Intelligence

> Discover newly launched meme coins from historically successful developers — as early as possible — by monitoring blockchain activity, analysing developer behaviour, and computing a proprietary **Alpha Score**.

**This is not a trading bot.** It is a production-grade desktop *intelligence* platform. The MVP is live: the app monitors **real Pump.fun activity on Solana mainnet** out of the box — every new Pump.fun token creation is detected over a WebSocket RPC subscription, decoded from the on-chain `Create` instruction, persisted to SQLite and pushed to the UI and notification pipeline in real time. Wallet clustering, identity detection, the full Alpha Score model and AI recommendations remain as wired-up stubs for later phases.

---

## Live Pump.fun monitoring (MVP)

**How it works:**

```
Pump.fun launch (mainnet)
  → logsSubscribe on the Pump.fun program (6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P)
  → filter transactions containing `Instruction: Create`
  → decode the Anchor CreateEvent from the `Program data:` log
  → extract mint, name, symbol, creator wallet, metadata URI, timestamp, signature
  → de-duplicate + persist to SQLite → Dashboard/Launches update live → notification → audit history
```

- **Live mode is the default.** Monitoring starts automatically on launch; no configuration needed.
- The RPC endpoint is configurable in **Settings → Monitoring** (defaults to the public
  `https://api.mainnet-beta.solana.com`; a dedicated provider like Helius/QuickNode/Triton is
  strongly recommended for reliability).
- The provider is self-healing: a watchdog resubscribes if the log stream goes silent and failed
  subscriptions retry with exponential backoff.
- When a launch's creator wallet matches a tracked developer, the launch is linked to them, its
  score is lifted to the developer's alpha score, and a **critical** high-alpha alert (with an OS
  toast) fires instead of the standard info notification.
- **Simulation mode** (synthetic launches, offline demo) remains available via Settings.

**Creator history intelligence.** Every launch in the feed is enriched with the observed on-chain
history of its creator wallet — total launches seen, launches in the last hour / 24 hours, and when
the wallet was first seen. Wallets that pump out ≥3 tokens per hour or ≥8 per day are flagged as
**serial deployers** (token farms) and hidden from the feed by default (toggleable), and their
launches are never escalated to critical alerts. All of it is computed from real persisted
CreateEvents — no estimates, no placeholders — and gets sharper the longer the app runs.

**Verify it yourself without launching the app:**

```bash
npm run smoke        # offline: decoder fixtures + creator-history aggregation on the real schema
npm run smoke:stats  # offline: just the creator-history aggregation smoke test
npm run smoke:live   # online:  streams real Pump.fun launches from mainnet for 60s and prints them
```

---

## Tech stack

| Layer            | Technology                                        |
| ---------------- | ------------------------------------------------- |
| Desktop shell    | **Electron 31**                                   |
| Build tooling    | **electron-vite** + **Vite 5**                    |
| UI               | **React 18** + **TypeScript 5** + **TailwindCSS 3** |
| Animation        | **Framer Motion**                                 |
| State            | **Zustand**                                       |
| Routing          | **React Router** (hash router)                    |
| Database         | **SQLite** (`better-sqlite3`)                     |
| ORM / migrations | **Drizzle ORM** + **drizzle-kit**                 |
| Icons            | **lucide-react**                                  |

---

## Architecture at a glance

The app follows a strict **process-separated, layered** architecture:

```
Renderer (React)  ──window.api──►  Preload (contextBridge)  ──IPC──►  Main (Node)
                                                                        │
                                          IPC handlers ► Services ► Repositories ► Drizzle ► SQLite
                                                              │
                                                          Engines (stubs)
```

- **`src/shared`** — types + constants imported by *both* processes (single source of truth, incl. the typed IPC contract).
- **`src/main`** — Node/Electron backend: database, repositories, services, engines and IPC handlers.
- **`src/preload`** — the only bridge; exposes a typed, promise-based `window.api` with context isolation on.
- **`src/renderer`** — the React app: pages, layout, reusable UI kit, Zustand stores.

Every IPC call returns a standard `{ ok, data } | { ok, error }` envelope; the preload unwraps it so renderer code uses ordinary `try/catch`.

---

## Getting started

### Prerequisites

- **Node.js ≥ 20**
- A C/C++ toolchain for the native `better-sqlite3` module (Python 3, `make`, a C++ compiler). These ship with Xcode Command Line Tools on macOS, `build-essential` on Linux, and the "Desktop development with C++" workload on Windows.

### Install

```bash
npm install
```

`postinstall` runs `electron-builder install-app-deps`, which rebuilds `better-sqlite3` against the Electron ABI.

### Database migrations

The schema lives in `src/main/database/schema.ts`. Generate SQL migrations after any schema change:

```bash
npm run db:generate     # emits SQL into ./drizzle
```

Migrations are applied **automatically on app startup** (and are idempotent). You can also open Drizzle Studio:

```bash
npm run db:studio
```

### Run in development

```bash
npm run dev
```

This starts electron-vite with hot-module reloading for the renderer and live-reload for the main/preload processes. On first launch the database is created in your OS user-data directory (seeded only with starter tags and a welcome notification — **no fake data**), and live Pump.fun monitoring begins immediately.

### Quality gates

```bash
npm run typecheck   # tsc for both the node and web tsconfigs
npm run lint        # eslint
npm run format      # prettier --write
npm run smoke       # offline decoder + creator-stats smoke tests
npm run smoke:stats # offline creator-history aggregation smoke test only
npm run smoke:live  # live mainnet smoke test (prints real Pump.fun launches)
```

### Production build

```bash
npm run build           # typecheck + bundle main/preload/renderer into ./out
npm run build:unpack    # unpacked app in ./release (no installer)
npm run build:win       # Windows NSIS installer
npm run build:mac       # macOS dmg
npm run build:linux     # Linux AppImage
```

---

## Project layout

```
crypto-alpha-intelligence/
├── electron.vite.config.ts      # main / preload / renderer build config
├── electron-builder.yml         # packaging config
├── drizzle.config.ts            # drizzle-kit config
├── tailwind.config.ts           # Bloomberg-style design tokens
├── tsconfig.{json,node,web}.json
├── drizzle/                     # generated SQL migrations (committed)
└── src/
    ├── shared/                  # types + constants (both processes)
    │   ├── constants.ts
    │   └── types/               # developer, wallet, launch, notification, …, ipc
    ├── main/                    # Electron main process (Node)
    │   ├── index.ts             # app bootstrap + window
    │   ├── database/            # client, schema, migrate, seed
    │   ├── repositories/        # one repo per table (data access)
    │   ├── services/            # business logic (developer, notification, …)
    │   ├── engines/             # monitoring, blockchain (live Pump.fun provider), alpha-score, identity, analytics
    │   ├── ipc/                 # typed IPC handlers
    │   └── lib/                 # logger, paths
    ├── preload/                 # contextBridge → window.api
    └── renderer/                # React app
        └── src/
            ├── pages/           # Dashboard, Developers, Notifications, Statistics, Settings
            ├── components/      # layout/, ui/ (design system), developers/
            ├── store/           # Zustand stores
            ├── hooks/           # useTheme
            └── lib/             # api wrapper, cn, formatters
```

---

## Database schema

Eight domain tables plus a join table, all defined in `src/main/database/schema.ts`:

| Table            | Purpose                                             |
| ---------------- | --------------------------------------------------- |
| `developers`     | Tracked developers, cached Alpha Score, monitoring flag |
| `wallets`        | Addresses linked to developers (clustering-ready)   |
| `launches`       | Detected token launches                             |
| `statistics`     | Time-series metric snapshots (charts)               |
| `notifications`  | In-app + desktop alerts                             |
| `settings`       | Typed key/value app settings                        |
| `history`        | Immutable audit log                                 |
| `tags`           | User-defined tags                                   |
| `developer_tags` | Developer ↔ Tag many-to-many join                   |

Timestamps are epoch-millisecond integers; foreign keys use `ON DELETE cascade`/`set null`; unique indexes protect `(address, chain)` pairs and tag names.

---

## What's implemented vs. stubbed

**Fully implemented:**
- **Live Pump.fun monitoring** — real on-chain launch detection over Solana WebSocket RPC with
  automatic reconnect, Anchor event decoding, developer matching and full pipeline integration.
- Complete DB layer, migrations, repositories.
- Launch, Developer & Notification services with validation, audit logging and desktop-notification side effects.
- The entire **Developers** workflow: add / edit / delete, enable/disable monitoring, search, sort, multi-facet filtering, tag management, SQLite persistence.
- Dark Bloomberg-style layout, navigation sidebar, three themes, a reusable UI kit, and five functional pages with live push updates.

**Real files, stub logic (next phases):**
- `AlphaScoreEngine` (launches carry a provisional score), `IdentityEngine` (wallet clustering), `AnalyticsEngine` (rollups), `EvmChainProvider` — real interfaces and lifecycle, logic to be filled in.

---

## License

UNLICENSED — © 2026 Voidpop.
