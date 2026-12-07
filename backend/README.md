# STUDIO Commerce API

Express + MongoDB, TypeScript throughout. 26 modules, 89 documented endpoints.

## Run it

```bash
npm install
cp .env.example .env          # every variable is listed there
npm run seed                  # catalogue + an admin account, printed to the console
npm run dev                   # http://localhost:3000
```

`seed` creates the admin itself if the database has none, and prints the
password. Registering through the UI instead leaves the account unconfirmed,
and confirming it needs `EMAIL` / `PASS` to be set — so on a local install,
seed first.

To choose the address, or to promote an account you already have:

```bash
npm run create-admin you@mail.com             # generates a password
npm run create-admin you@mail.com "my pass"   # or set your own
```

Swagger is at `/swagger-docs`. `postman_collection.json` is generated from the
routers, so it does not drift from the code.

### MongoDB needs to be a replica set

Transactions are unavailable on a standalone `mongod`, and the application says
so loudly at boot before falling back to compensating actions. The critical
paths do not depend on transactions — stock and coupon caps are enforced by
conditional atomic updates — but run a replica set in production anyway.

`docker compose up` provides one; `docker-compose.dev.yml` adds MailHog so
registration works without real SMTP credentials.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | tsx watch, no build step |
| `npm run build` | `tsc` → `dist/` |
| `npm start` | run the compiled build |
| `npm run typecheck` | types only |
| `npm test` | vitest, unit + e2e |
| `npm run test:coverage` | with a v8 coverage report |
| `npm run create-admin <email> [password]` | create or promote an admin (confirmed) |
| `npm run seed [email]` | starter catalogue, creating an admin if none exists (`-- --reset` clears it) |

Tests spin up an in-memory MongoDB **replica set**, so transactions behave as
they do in production rather than silently taking the fallback path. The first
run downloads a mongod binary.

## Layout

```
src/
├── config/       env validation, database, cloudinary, passport
├── middleware/   auth, permissions, validation, cors, security, errors, uploads
├── shared/       AppError, BaseRepository, logger, permissions, pagination
├── jobs/         the in-process scheduler
├── modules/      one folder per module: model · repository · service ·
│                 controller · validation · router
└── routes/       the mount table
docs/             Swagger, one file per area
test/             unit/ · e2e/ · helpers/
```

Every module owns its collections. Cross-module reads go through the owning
module's service; nothing reaches into another module's repository.

## Authorisation

Routes assert **permissions**, never role names. Roles are bundles defined in
`shared/permissions.ts`:

| Role | Holds | Denied |
|---|---|---|
| `catalogue` | products, categories, brands, content, stock, moderation | anything touching money or users |
| `support` | any order, status changes, return decisions, read users | catalogue, pricing, roles |
| `finance` | payments, refunds, reports, audit log, payouts | writes outside money |
| `admin` | everything, including role assignment | — |
| `user` | own resources only | every `.any` permission |

Deciding a return and refunding it are separate permissions on purpose.

## Conventions

**Responses.** `{ success, data, meta? }` on success,
`{ success: false, message, requestId }` on failure. `POST /order` also returns
`results` for the deployed frontend; treat it as deprecated.

**Errors.** One handler. Mongoose and JWT failures map to real status codes.
Production never echoes an internal message; the `requestId` in the body finds
the log line.

**Pagination.** `?page` and `?limit`, clamped against a configured maximum,
with `meta` on the response.

**Logging.** One JSON object per line in production. `requestId` and
`correlationId` travel through an `AsyncLocalStorage`, so a service five layers
deep logs with both attached.

## Documentation

| File | Contents |
|---|---|
| `AUDIT-REPORT.md` | The production-readiness audit: what was found and fixed |
| `PRODUCTION-CHECKLIST.md` | Deployment checklist and manual verification |
| `HARDENING.md` | Which parts of the architecture design landed on this stack |
| `FRONTEND-GUIDE.md` | Endpoint reference and response shapes |
| `REFACTOR-PHASE-*.md` | How the codebase got here |
| `../docs/architecture/` | The design for a NestJS + PostgreSQL successor |
