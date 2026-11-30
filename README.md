# FilmLink Mobile (`expo-foundation`)

React Native + Expo SDK 58 + Expo Router + NativeWind v4 mobile client for FilmLink (`Mobile/` workspace, package `expo-foundation`, Expo app `FilmLink`, URL scheme `filmlink`), verified by deterministic code-level checks and generated verification reports. User-facing UI copy is in Vietnamese.

## Documentation Map

| Document | Purpose |
| :--- | :--- |
| [AGENTS.md](./AGENTS.md) | Mandatory agent instructions, SDK 58 docs policy, and workspace command summary |
| [architecture-and-verification.md](./.agents/rules/architecture-and-verification.md) | Enforced layer boundaries, banned patterns, and verification rules |
| [graphify-workflow.md](./.agents/rules/graphify-workflow.md) | Graph-first navigation and incremental AST refresh via `graphify-out/` |
| [LIVE_API_INTEGRATION_PLAN.md](./LIVE_API_INTEGRATION_PLAN.md) | Active integration status, draft persistence design, and Phases 1–6 roadmap |
| [BACKEND_API_CONTRACT.md](./BACKEND_API_CONTRACT.md) | Mobile-scoped 30-endpoint contract, backend gaps, and upstream doc errata |
| [api-list/api/README.md](./api-list/api/README.md) | Read-only Backend REST API snapshot (89 endpoints across 22 controllers) |
| [docker/README.md](./docker/README.md) | Local PostgreSQL 19 + pgvector + Flyway (35 migrations) + seeded test data |
| [AI_NEGATIVE_PREVIEW_FLOW_SPEC.md](./AI_NEGATIVE_PREVIEW_FLOW_SPEC.md) | Mobile implemented (strict Live API, `negative-preview` slice); Backend handoff pending |

## Prerequisites & Quick Start

- **Runtime:** `Node >= 24` (runs `.ts` tooling scripts directly) and `pnpm@12.16.1`.
- **Core stack (`package.json`):** Expo `~58.0.26`, React `19.3.0`, React Native `0.88.1`, Expo Router `~58.0.32` (`typedRoutes: true`), `expo-image-picker ~58.0.10`, `expo-media-library ~58.0.14`, `expo-linking ~58.0.17`, NativeWind `^4.2.7`, Tailwind CSS `^3.4.19`, TanStack Query `^5.107.1`, Zod `^4.6.7`, TypeScript `~6.0.3`, Biome `2.6.8`.

1. Install dependencies (always add Expo/RN packages with `pnpm expo install <package>` so SDK-compatible versions are resolved):

   ```bash
   pnpm install
   ```

2. Create `.env` from [`.env.example`](./.env.example):

   ```bash
   cp .env.example .env
   ```

   - `EXPO_PUBLIC_API_URL` (e.g. `http://localhost:8080/api/v1`) is **required** at startup: [`src/shared/config/index.ts`](./src/shared/config/index.ts) fails fast with `EnvError` if it is missing or invalid (`test/setup.ts` supplies a fallback URL only for Jest).
   - [`resolveRuntimeApiUrl`](./src/shared/config/env.ts) keeps `localhost` on Web, rewrites loopback hosts (`localhost`, `127.0.0.1`, `::1`) to the Expo `hostUri`/`debuggerHost` LAN IP on physical devices (ignoring tunnel hosts `.exp.direct`, `.ngrok.io`, `.ngrok-free.app`), and falls back to `10.0.2.2` on the Android emulator.
   - When running Expo Web (`http://localhost:8081`), ensure Backend `CORS_ALLOWED_ORIGINS` includes `http://localhost:8081` alongside `http://localhost:3000` and `http://localhost:5173`.
   - For a local database and seeded test accounts (such as `photographer@filmlink.vn` / `FilmLink@2026`), follow [`docker/README.md`](./docker/README.md).

3. Launch the app:

   ```bash
   pnpm start      # Metro bundler (or pnpm web / pnpm android / pnpm ios)
   ```

## Product Scope & Runtime Contracts

- **Role Scope (`PHOTOGRAPHER` & `PHOTOGRAPHY_EXPERT` only):** [`session.ts`](./src/shared/api/session.ts) rejects `FILM_LAB_OWNER`, `ADMIN`, and `MODERATOR` accounts on login, refresh, and session bootstrap.
- **Live vs. Prototype Slices (`45` methods on [`endpoints.ts`](./src/shared/api/endpoints.ts)):**
  - **Live Backend wired (`29` of `30` Mobile-scoped live endpoints):** `auth`, `home`, `services`, `orders` (plus Digital Film Archive), `ai-advisor` (live RAG chatbot), and `profile` (`GET /accounts/me`, `PUT /accounts/me/password`, `POST /auth/logout`), plus `GET /files` consumed via opaque signed URLs.
  - **Mobile-Implemented, Pending Backend Handoff (`10` endpoints):** `negative-preview` & Film Lab Print Orders (`POST /ai/negative-previews/sessions`, `/generate`, `GET /sessions`, `GET /sessions/{id}`, `POST /unlock-download`, `GET /download`, `GET /public/print-sizes`, `GET /public/film-labs/{labId}/print-prices`, `POST /print-orders/quote`, `POST /print-orders`) wired in strict Live API mode (zero mock fallback).
  - **Blocked on Backend:** `answerScheduleChange` (awaiting `changeId` on `GET /api/v1/orders/{id}`) and `6` notification client stubs in [`endpoints.ts`](./src/shared/api/endpoints.ts) (`/notifications/**` returns `404`).
  - **Local UI prototypes:** `marketplace` and `community` (hidden from the tab bar via `href: null`), `expert` (studio/upgrade), and local profile metadata edits (`fullName`, `phoneNumber`, `bio`).
- **Session, Refresh Mutex & Cache Policy:**
  - Native stores `AuthSession` (`filmlink.session.v1`) in `expo-secure-store` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`); Expo Web falls back to browser `localStorage` (note: plaintext web storage carries XSS token-exposure risk).
  - [`session-manager.ts`](./src/shared/api/session-manager.ts) and [`http.ts`](./src/shared/api/http.ts) serialize token refreshes via a single-flight `/auth/refresh` mutex, retry `401` once, and clear session + private TanStack Query caches (`accounts`, `orders`, `archive`, `chatbot`, `negativePreview`) on `400`/`401`/`403` refresh failure, logout, or account switch.
  - All API responses are Zod-validated (`ResponseShapeError` on mismatch) and map backend failures to RFC 9457 `ProblemDetail` (`ApiError`, `78` `ErrorCode` values — `70` live BE + `8` AI negative-preview/print codes — preserving extension fields such as `lockReason`).
  - TanStack Query ([`query-client.ts`](./src/shared/api/query-client.ts), [`query-keys.ts`](./src/shared/api/query-keys.ts)) sets `MAX_QUERY_RETRIES = 2` (skipping `400/401/403/404/409/413/422/429`), `mutations.retry = 0`, `DEFAULT_STALE_TIME_MS = 30s`, `CATALOG_STALE_TIME_MS = 5m`, and `SIGNED_URL_STALE_TIME_MS = 10m` inside the 15-minute signed media URL TTL (refetching parent resources on `403 STORAGE_LINK_INVALID`).
- **Connection-Loss Draft Persistence:** [`useDraftPersistence`](./src/shared/hooks/useDraftPersistence.ts), [`draft-storage.ts`](./src/shared/lib/draft-storage.ts), and [`media-files.ts`](./src/shared/lib/media-files.ts) persist unsaved form drafts atomically (`<file>.writing.tmp` -> move overwrite) under `${Paths.document}/filmlink-drafts/${accountKey}__${flowKey}.json` (plus `${Paths.document}/filmlink-drafts/media/` for local negative media, Web `localStorage` / memory fallback) across `9` flow keys (`services_lab_selection`, `services_booking_wizard`, `orders_action_draft`, `marketplace_draft`, `community_draft`, `expert_draft`, `ai_advisor_draft`, `negative_preview`, `print_order`) with a `400ms` debounce, `7`-day TTL, persistent `idempotencyKey`, and `DraftSecretError` protection blocking signed URLs.

## Feature Status & Pending Backend Handoff

[`AI_NEGATIVE_PREVIEW_FLOW_SPEC.md`](./AI_NEGATIVE_PREVIEW_FLOW_SPEC.md) is **authorized and implemented in Mobile** (`src/features/negative-preview/`, `src/app/(modals)/negative-preview.tsx`, `40` `neg-preview.*` `testID`s registered in [`feature-map.json`](./feature-map.json)) using strict Live API mode (zero mock fallback). Its matching backend endpoints and migrations in `FA26SE088-backend` remain **pending backend handoff** — **DO NOT** modify `FA26SE088-backend` from this Mobile workspace.

## Folder Structure & Architecture

`expo-foundation` organizes source code into three layers under `src/` with mirrored tests under `test/`:

```text
Mobile/ (package: expo-foundation)
├── .agents/
│   ├── rules/                         # architecture-and-verification.md, graphify-workflow.md
│   └── skills/                        # 8 workspace runbooks (build-filmlink-feature, verify-and-triage, ...)
├── api-list/                          # Read-only Backend API markdown snapshot & graph
├── docker/                            # Local Postgres 19 + Flyway + seed stack
├── graphify-out/                      # Persistent knowledge graph (query first, refresh after edits)
├── scripts/
│   ├── gen-feature.ts                 # Feature scaffold: feature slice + route + mirrored tests + feature-map.json
│   └── verify/                        # architecture.ts, feature-map.ts, run.ts, and *.test.ts self-tests
├── src/
│   ├── global.css                     # NativeWind CSS entry
│   ├── app/                           # Thin Expo Router shell (<= 35 lines; no useState/useReducer/useEffect)
│   │   ├── _layout.tsx                # Root AppProviders, StatusBar, useSessionBootstrap, modal config
│   │   ├── index.tsx                  # IndexGate redirecting hydrated sessions to /(tabs) or /(auth)/login
│   │   ├── (auth)/                    # _layout, login, register, verify-otp, forgot-password, reset-password
│   │   ├── (tabs)/                    # _layout, index, services, ai, orders, profile; gated expert; hidden marketplace & community
│   │   ├── (modals)/                  # ai-advisor, expert-upgrade, negative-preview
│   │   └── archive/[archiveRollId].tsx
│   ├── features/                      # 10 vertical slices (auth, home, services, orders, marketplace, community, expert, ai-advisor, negative-preview, profile)
│   │   └── <slice>/
│   │       ├── model/                 # Pure state, reducers, filters, and mappers
│   │       ├── ui/                    # Screens & sections composed from @/shared/ui primitives
│   │       └── index.ts               # Public slice barrel export
│   └── shared/                        # Cross-cutting foundation (never imports @/features/* or @/app/*)
│       ├── theme/                     # Light / Dark / System tokens, themeStore, useTheme()
│       ├── ui/                        # Theme-aware UI primitives (Screen, Card, Button, Input, Icon, AiTabButton, MediaImage, ...)
│       ├── domain/                    # Enums, types, options, validators/, stores/, mock-data
│       ├── hooks/                     # Sole boundary for useEffect & timers (useDraftPersistence, useSessionBootstrap, useCountdown, timeout)
│       ├── lib/                       # draft-storage, media-files, problem-detail, route-params, store, formatters, cn, result
│       ├── api/                       # contracts/, endpoints, http, session, session-manager, single-flight, query-client, query-keys
│       ├── config/                    # Zod-validated env & runtime loopback/LAN URL resolution
│       └── providers/                 # Root SafeAreaProvider & QueryClientProvider
├── test/                              # Mirrored Jest + React Native Testing Library (RNTL v14) + fast-check suite
│   ├── app/                           # Route & layout tests
│   ├── features/<slice>/              # Mirrored model/*.test.ts & ui/*.test.tsx tests
│   ├── shared/<slice>/                # Mirrored unit, boundary, and UI primitive tests
│   ├── mocks/                         # expo-secure-store and expo-file-system test mocks
│   └── setup.ts                       # Global Jest environment & mock setup
├── app.json                           # Expo SDK 58 config (scheme: filmlink, typedRoutes, plugins)
├── biome.json                         # Formatter, linter, complexity, and restricted-import config
├── feature-map.json                   # Bidirectional feature, route, and testID registry
├── jest.config.js                     # jest-expo config & 80% global coverage thresholds
├── package.json                       # Scripts and pinned dependencies
├── tailwind.config.js                 # NativeWind preset, darkMode: 'class', and theme tokens
└── tsconfig.json                      # TypeScript strict settings & @/* path alias
```

### Layer Boundaries & Code Guardrails

Enforced automatically by [`scripts/verify/architecture.ts`](./scripts/verify/architecture.ts), [`scripts/verify/feature-map.ts`](./scripts/verify/feature-map.ts), [`biome.json`](./biome.json), and [`tsconfig.json`](./tsconfig.json):

- **Zero comments in `src/`:** `//`, `/* */`, and `{/* */}` are rejected across all `.ts`/`.tsx` files in `src/`.
- **Strict layer isolation & barrel imports:** Cross-slice imports must use `@/shared/<slice>` or `@/features/<slice>` barrels (no sibling-feature imports, no `src/shared` imports from `features`/`app`, no deep internal `@/shared/<slice>/*` imports, and no cross-slice `../..` relative imports).
- **Thin routes (`src/app/`):** Route files must stay `<= 35` lines and cannot call `useState`, `useReducer`, `useEffect`, or `useLayoutEffect`.
- **Effects & timers boundary:** `useEffect`, `useLayoutEffect`, `setTimeout`, `setInterval`, `requestAnimationFrame`, and `requestIdleCallback` are allowed only inside `src/shared/hooks/`.
- **No raw React Native UI primitives in `features/` or `app/`:** `Text`, `Pressable`, `TouchableOpacity`, `Button`, `TextInput`, and `StyleSheet` imports from `react-native` are banned in `src/features/**` and `src/app/**`; compose UI from `@/shared/ui`.
- **Feature-map parity:** Every `src/features/<id>/` directory and every static `testID="..."` string literal in `src/features/*/ui/*.tsx` must match [`feature-map.json`](./feature-map.json) (`pnpm check:features` validates parity without mutating files).
- **Biome & TypeScript rules:** `noExplicitAny`, `noConsole` (outside `scripts/**`), `noFloatingPromises`, cognitive complexity `<= 15`, `strict`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly`, and `allowImportingTsExtensions`.

### Light / Dark / System Theme & Styling

- Configured via `"userInterfaceStyle": "automatic"` in [`app.json`](./app.json), `darkMode: 'class'` in [`tailwind.config.js`](./tailwind.config.js), [`babel.config.js`](./babel.config.js), [`metro.config.js`](./metro.config.js), and [`src/global.css`](./src/global.css).
- [`src/shared/theme/theme.ts`](./src/shared/theme/theme.ts) manages `themeStore` (`'system' | 'light' | 'dark'`, defaulting to `'system'` in memory only — not persisted across restarts) and `resolveThemeMode` (falling back to `'light'` when the OS scheme is unspecified). `setThemePreference` updates `themeStore` and calls NativeWind `colorScheme.set(preference)` inside a `try/catch`.
- Users switch themes in Profile Settings (`/(tabs)/profile`, [`ProfileScreen.tsx`](./src/features/profile/ui/ProfileScreen.tsx)) via `FilterChipGroup` (`Hệ thống`, `Sáng (Light)`, `Tối (Dark)`).
- Because [`tailwind.config.js`](./tailwind.config.js) binds static light `colors` from [`tokens.ts`](./src/shared/theme/tokens.ts), theme-adaptive components must read runtime colors via `useTheme().palette` (`lightPalette` / `darkPalette`) and `@/shared/ui` primitives rather than relying on Tailwind color classes alone.
- Inside `src/` (outside `src/shared/theme/tokens.ts`), raw color literals (`#...`, `rgb(...)`, `rgba(...)`, `hsl(...)`, `hsla(...)`) and arbitrary Tailwind bracket values (`bg-[#...]`, `p-[13px]`) are banned.

## Verification Gates & Testing

- **Test placement:** Placing `*.test.ts` or `*.test.tsx` inside `src/` fails `pnpm check:arch` (`no-tests-in-src`). All Jest, React Native Testing Library (RNTL v14), and `fast-check` property tests live under `test/`, and every non-barrel `.ts` module in `src/shared/{lib,config,api,hooks}` and `src/features/*/model` must have a mirrored `*.test.ts` file under `test/` (`mirrored-tests`).
- **Coverage & test setup:** [`jest.config.js`](./jest.config.js) (`jest-expo`, `roots: ['<rootDir>/test']`) enforces global `80%` thresholds (`lines`, `statements`, `functions`, `branches`) over `src/shared/**/*.{ts,tsx}` and `src/features/**/model/**/*.ts` (excluding `index.ts`). [`test/setup.ts`](./test/setup.ts) provides a fallback `EXPO_PUBLIC_API_URL` and mocks `react-native-safe-area-context`, `expo-secure-store`, and `expo-file-system`.
- **`pnpm verify` (7 deterministic gates -> [`reports/verification.md`](./reports/verification.md)):**
  1. `pnpm typecheck` (`tsc --noEmit`)
  2. `pnpm lint` (`biome check .`)
  3. `pnpm check:arch` (`scripts/verify/architecture.ts`)
  4. `pnpm check:features` (`scripts/verify/feature-map.ts`)
  5. `pnpm test:scripts` (`scripts/**/*.test.ts` via Node `--test`)
  6. `pnpm test --coverage` (`jest --coverage`)
  7. `pnpm check:deps` (`expo install --check`)
- **`pnpm verify:full`:** Runs the 7 gates above plus `pnpm run doctor` (`expo-doctor`). Emits [`reports/verification.md`](./reports/verification.md) with gate timings, coverage summary, feature map + Mermaid navigation flow, and git-based Human Review Risk Triage.

## Commands

| Category | Command | Purpose |
| :--- | :--- | :--- |
| Setup & Run | `pnpm install` / `pnpm start` | Install deps / start Metro (`pnpm android`, `pnpm ios`, `pnpm web`) |
| Dependencies | `pnpm expo install <package>` | Install SDK 58-compatible Expo or React Native packages |
| Scaffolding | `pnpm gen:feature <name>` | Scaffold kebab-case feature slice, `src/app/<name>.tsx`, mirrored `test/`, and `feature-map.json` entry |
| Formatting | `pnpm lint:fix` | Format, organize imports, and apply safe lint fixes (`biome check --write .`) |
| Verification | `pnpm verify` / `pnpm verify:full` | Run all 7 gates (or 8 with `expo-doctor`) and emit `reports/verification.md` |
| Targeted Checks | `pnpm typecheck`, `pnpm lint`, `pnpm check:arch`, `pnpm check:features`, `pnpm test`, `pnpm test:scripts`, `pnpm check:deps`, `pnpm run doctor` | Run individual gates during debugging |
| Web Bundle | `pnpm export:web` | Build production Metro + NativeWind + Expo Router web bundle (`dist/`) |
| Knowledge Graph | `& (Get-Content graphify-out\.graphify_python) -m graphify query "<q>"` / `update .` | Query `graphify-out/graph.json` before broad searches; refresh AST graph after `src/` edits |
