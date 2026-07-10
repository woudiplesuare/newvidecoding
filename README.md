# Crypto Alpha Intelligence

> Discover newly launched meme coins from historically successful developers — as early as possible — by monitoring blockchain activity, analysing developer behaviour, and computing a proprietary **Alpha Score**.

**This is not a trading bot.** It is a production-grade desktop *intelligence* platform. This repository currently contains the **project foundation only** — a clean, fully-typed, end-to-end working base for all future development. Blockchain monitoring, wallet clustering, identity detection, the Alpha Score model and AI recommendations exist as real, wired-up files with **stub implementations** ready to be filled in.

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

This starts electron-vite with hot-module reloading for the renderer and live-reload for the main/preload processes. On first launch the database is created in your OS user-data directory and seeded with placeholder data.

### Quality gates

```bash
npm run typecheck   # tsc for both the node and web tsconfigs
npm run lint        # eslint
npm run format      # prettier --write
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
    │   ├── engines/             # monitoring, blockchain, alpha-score, identity, analytics (stubs)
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

**Fully implemented (foundation):**
- Complete DB layer, migrations, repositories, seed data.
- Developer & Notification services with validation, audit logging and desktop-notification side effects.
- The entire **Developers** workflow: add / edit / delete, enable/disable monitoring, search, sort, multi-facet filtering, tag management, SQLite persistence.
- Dark Bloomberg-style layout, navigation sidebar, three themes, a reusable UI kit, and five functional pages.

**Real files, stub logic (next phases):**
- `MonitoringEngine`, `BlockchainConnector`, `AlphaScoreEngine`, `IdentityEngine`, `AnalyticsEngine` — all expose their real interfaces and lifecycle, but perform no on-chain work yet.

---

## License

UNLICENSED — © 2026 Voidpop.
