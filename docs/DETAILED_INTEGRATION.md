**DETAILED Integration Guide — otp-telegram-longcelot**

This guide walks step-by-step through creating a minimal demo project that uses the published `otp-telegram-longcelot` package. It includes scaffold commands, required dependencies, how to configure the database and environment, how to run migrations (using the package migrations), recommended `package.json` scripts, and common troubleshooting tips.

Contents
- Quick summary (commands)
- Prerequisites
- Scaffold a new project
- Install dependencies
- Create `.env` (example)
- Database setup (Docker + Postgres)
- Run migrations (two methods)
- Minimal `src/index.ts` (two variants)
- Recommended `package.json` scripts
- Dev / build / start workflows
- Docker + `.env` convenience
- Troubleshooting
- Security notes

Quick summary (copy/paste)
```bash
# scaffold
mkdir otp-demo && cd otp-demo
pnpm init -y

# install runtime package
pnpm add otp-telegram-longcelot dotenv

# dev dependencies for migration tooling and TS dev
pnpm add -D typescript ts-node @types/node knex pg

# create .env (see example below) and start Postgres
docker run --rm --name otp-dev -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=otp_dev -p 5432:5432 -d postgres:15

# run migrations (env override ensures package uses pg, not sqlite)
DATABASE_CLIENT=pg \
DATABASE_URL='postgres://postgres:postgres@localhost:5432/otp_dev' \
npx knex --knexfile ./node_modules/otp-telegram-longcelot/knexfile.cjs \
  --migrations-directory ./node_modules/otp-telegram-longcelot/migrations \
  migrate:latest

# run server (packaged server)
node node_modules/otp-telegram-longcelot/dist/server.js
```

Prerequisites
- Node 18+ (LTS recommended)
- pnpm (or npm/yarn) installed
- Docker (for local Postgres) or an existing Postgres instance

Scaffold a new project
```bash
mkdir otp-demo
cd otp-demo
pnpm init -y
```

Install dependencies
- Runtime: the published package + dotenv
```bash
pnpm add otp-telegram-longcelot dotenv
```
- Dev / tooling (for migrations and TypeScript dev)
```bash
pnpm add -D typescript ts-node @types/node knex pg
```
Notes:
- `knex` CLI is needed to run migrations if you don't rely on the package server auto-running them.
- `pg` is the Postgres driver; if you use MySQL/MariaDB change to `mysql2`.

Create `.env` (example)
Create a `.env` file in the demo root (copy values from your package `.env.example` and update secrets):
```env
DATABASE_CLIENT=pg
DATABASE_URL=postgres://postgres:postgres@localhost:5432/otp_dev
NODE_ENV=development
JWT_SECRET=change_me
HMAC_SECRET=change_me
TELEGRAM_BOT_TOKEN=YOUR_TELEGRAM_BOT_TOKEN
PORT=3000
```

Database setup (Docker + Postgres)
Option A — Docker (quick, local):
```bash
docker run --rm --name otp-dev \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=otp_dev \
  -p 5432:5432 -d postgres:15
# verify
psql "postgres://postgres:postgres@localhost:5432/otp_dev" -c '\\l'
```

Option B — use an existing Postgres instance: set `DATABASE_URL` accordingly in `.env`.

Run migrations (two methods)
Important: the package ships its migrations and knexfile inside the published package under `node_modules/otp-telegram-longcelot/`.

Method 1 — use the package's migrations directly (recommended):
```bash
# ensure knex CLI & driver are installed in demo
pnpm add -D knex
pnpm add pg

# run migrations while overriding env so knex uses pg
DATABASE_CLIENT=pg \
DATABASE_URL='postgres://postgres:postgres@localhost:5432/otp_dev' \
npx knex --knexfile ./node_modules/otp-telegram-longcelot/knexfile.cjs \
  --migrations-directory ./node_modules/otp-telegram-longcelot/migrations \
  migrate:latest
```
Notes:
- We set `DATABASE_CLIENT` inline because the package's `knexfile.cjs` defaults to sqlite3 when no env is present — this avoids sqlite3 native bindings being required.
- Use absolute/relative paths to the package's `knexfile.cjs` and `migrations` so the CLI doesn't change working directory unexpectedly.

Method 2 — copy migrations into your project (works when you prefer local migrations dir):
```bash
cp -r node_modules/otp-telegram-longcelot/migrations ./migrations
npx knex --knexfile ./node_modules/otp-telegram-longcelot/knexfile.cjs migrate:latest
```

Minimal `src/index.ts` (two variants)
Variant A — run the packaged server directly (simplest)
```ts
// src/index.ts
import 'dotenv/config';
// Start the server shipped inside the package (this file runs migrations and starts Express + bot)
import 'otp-telegram-longcelot/dist/server.js';
```

Variant B — construct services yourself (advanced, for customizing wiring)
```ts
// src/index.ts
import 'dotenv/config';
import { KnexStorage } from 'otp-telegram-longcelot/dist/adapters/knexStorage.js';
import { AuthService } from 'otp-telegram-longcelot/dist/core/auth.js';
import createApp from 'otp-telegram-longcelot/dist/app.js';

async function start() {
  const storage = new KnexStorage();
  const auth = new AuthService(storage);
  const app = createApp({ storage, auth, bot: null, limiter: undefined });
  app.listen(process.env.PORT || 3000, () => console.log('listening'));
}
start();
```
Notes:
- Using `dist/*` paths allows reusing package internals. Be aware this couples your code to package internals and may break across major versions.

Recommended `package.json` scripts
Add these scripts to your demo `package.json`:
```json
"scripts": {
  "dev": "ts-node src/index.ts",
  "start": "node node_modules/otp-telegram-longcelot/dist/server.js",
  "migrate": "knex --knexfile ./node_modules/otp-telegram-longcelot/knexfile.cjs --migrations-directory ./node_modules/otp-telegram-longcelot/migrations migrate:latest",
  "migrate:rollback": "knex --knexfile ./node_modules/otp-telegram-longcelot/knexfile.cjs --migrations-directory ./node_modules/otp-telegram-longcelot/migrations migrate:rollback"
}
```
If you install `knex` locally you can omit `npx` when running scripts.

Dev / build / start workflows
- Development (TypeScript + ts-node)
  - `pnpm run dev`
- Run packaged server directly (production-like)
  - `pnpm start`
- Run migrations
  - `pnpm run migrate`

Docker + `.env` convenience (if you prefer docker-compose)
- You can reuse the `docker-compose.yml` shipped in the package repo to bring up Postgres, run migrations, and start the app. Or use a small `docker run` command (see Database setup).
- Keep a local `.env` in your demo with secrets. Do NOT commit it to git. Add `.env` to `.gitignore`.

Troubleshooting
- Knex CLI complains about sqlite3 / missing bindings:
  - Ensure `DATABASE_CLIENT` and `DATABASE_URL` are set when invoking `knex` so it chooses `pg` instead of `sqlite3`.
  - Example: `DATABASE_CLIENT=pg DATABASE_URL='postgres://...' npx knex --knexfile ... migrate:latest`.
- `knex` not found / `sh: 1: knex: not found`:
  - Install `knex` locally (dev dep): `pnpm add -D knex`.
- Migrations path missing when server runs:
  - The package includes migrations in `node_modules/otp-telegram-longcelot/migrations` (package v0.1.4+). Use the package-relative path or copy the migrations locally.
- Port or DB connection errors:
  - Verify `DATABASE_URL` and that Postgres is accessible from your machine/container.

Security notes
- Never commit `.env` or tokens to source control. Remove any accidentally committed secrets and rotate tokens immediately.
- If you used an `NPM_TOKEN` in `.env` for publish, revoke it and create a new one via npm settings.

FAQ / Quick answers
- Q: Can I use MySQL or MariaDB?
  - A: Yes: install `mysql2`, set `DATABASE_CLIENT=mysql2` and set `DATABASE_URL` appropriately. Run migrations as above.
- Q: Do I have to run migrations manually?
  - A: No — the package's `server.js` tries to run migrations at startup (package-relative migrations). However, a recommended workflow is to run migrations explicitly before starting the app in production.

Appendix — Example full `package.json` for `otp-demo`
```json
{
  "name": "otp-demo",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "ts-node src/index.ts",
    "start": "node node_modules/otp-telegram-longcelot/dist/server.js",
    "migrate": "DATABASE_CLIENT=pg DATABASE_URL='postgres://postgres:postgres@localhost:5432/otp_dev' npx knex --knexfile ./node_modules/otp-telegram-longcelot/knexfile.cjs --migrations-directory ./node_modules/otp-telegram-longcelot/migrations migrate:latest",
    "migrate:rollback": "npx knex --knexfile ./node_modules/otp-telegram-longcelot/knexfile.cjs --migrations-directory ./node_modules/otp-telegram-longcelot/migrations migrate:rollback"
  },
  "dependencies": {
    "dotenv": "^16.0.0",
    "otp-telegram-longcelot": "^0.1.4"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "ts-node": "^10.0.0",
    "knex": "^2.5.1",
    "pg": "^8.11.3"
  }
}
```

If you'd like, I can:
- Generate a ready-to-copy `otp-demo` scaffold in this workspace (with `src/index.ts`, `package.json`, `.env.example`) and run migrations here, or
- Create a short shell script that installs deps and runs migrations for users.

End of guide.
