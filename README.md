# FilmLink Mobile

React Native + Expo SDK 58 + Expo Router + NativeWind v4 mobile client for FilmLink (`Mobile/` workspace, package `expo-foundation`, Expo app `FilmLink`, URL scheme `filmlink`), verified by deterministic code-level checks and generated verification reports. User-facing UI copy is in Vietnamese.

## Download preview apk
https://expo.dev/accounts/capstoneprojectfa26se088/projects/film-link/builds/2a225b8f-d259-4272-a43a-9ce8dab0f292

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
