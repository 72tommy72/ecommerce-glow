# Final Backend Audit

Second pass. It deliberately ran checks the first pass did not — memory
retention, dead code, N+1 access, injection surfaces, CORS behaviour, upload
handling — rather than repeating the same scans and reporting the same results.

---

## 1. Issues found

### Security

| Severity | Issue |
|---|---|
| **High** | **CORS reflected any origin with credentials.** With `ALLOWED_ORIGINS=*` the middleware echoed the caller's own origin *and* set `Allow-Credentials: true`. That is the exact combination the spec forbids `*` with credentials to prevent: any website could then make authenticated cross-origin requests on behalf of a signed-in visitor. |
| **High** | **File uploads accepted anything, at any size.** `fileUpload()` was called with no arguments everywhere, and with no argument the mime filter was skipped entirely. An `.html` or a script-bearing `.svg` would be accepted, stored, and served from a trusted domain. No size limit either, so one request could exhaust disk. |
| **Medium** | **Credential rate limiting keyed on IP alone.** Defeated by a botnet spreading one password across many addresses. |
| **Medium** | **No Content-Security-Policy.** A JSON API renders nothing, so the strictest policy costs nothing and neutralises any response a browser is tricked into treating as a document. |
| **Medium** | **Production accepted a CORS wildcard.** Validation required `ALLOWED_ORIGINS` to be set but not to be meaningful. |
| **Low** | **Multer errors surfaced as 500s.** A rejected upload looked like a server fault. |

### Reliability and memory

| Severity | Issue |
|---|---|
| **High** | **The OAuth request-token store leaked.** Entries were removed only when a handshake completed. A visitor who starts a Twitter login and closes the tab — most of them — left a row behind for the life of the process. |
| **Low** | **The rate limiter only pruned on the request path**, above a 5000-entry threshold. A steady scan could hold it near that line and pay an O(n) sweep on every request. |

### Correctness

| Severity | Issue |
|---|---|
| **Medium** | **Login returned the JWT in `message`.** Every other endpoint uses `message` for human-readable text; one endpoint using it for a credential is a trap for the next client. |
| **Low** | Dead code: `isStaff`, `cancelOrderSchema`, and an unused `ALLOWED_MIME_TYPES` export that revealed the upload filter was never applied. |

### Performance

| Severity | Issue |
|---|---|
| **Medium** | **N+1 on the two hottest paths.** `buildOrderProducts` fetched one product per cart line, sequentially — a ten-item cart was ten round trips inside checkout. `cart.service` did the same on every cart read, which is every page load. |
| **Low** | Three list endpoints return unbounded arrays (categories, subcategories, coupons). |

---

## 2. Issues fixed

**CORS.** An origin gets credentials only when it was named explicitly. A
wildcard configuration now answers `*` and withholds credentials, which is the
only combination a browser treats as safe. Production refuses to start with a
wildcard at all.

**Uploads.** The allowlist defaults to images instead of to nothing, a 5 MB cap
and file/field counts are enforced, and multer's own errors map to 400. The
limitation is documented in the code: `file.mimetype` is what the client
claimed, not what the bytes are — content sniffing belongs at the storage layer.

**OAuth store.** Expired entries are swept on a timer and on write, and the map
is capped so a flood cannot exhaust memory either.

**Rate limiting.** Credential endpoints key on IP *and* the identifier being
tried, closing each other's gap. A background sweeper replaces the
request-path prune.

**CSP.** `default-src 'none'; frame-ancestors 'none'; base-uri 'none';
form-action 'none'`, with the Swagger route exempted.

**Login response.** Returns `token` and `data.token`. `message` still carries
it, marked deprecated in the code, so the deployed frontend keeps working.

**N+1.** Both loops became a single `$in` query with an in-memory index.

**Dead code** removed.

**Structured logging.** A `logger` writing one JSON object per line in
production and something readable in development, with values redacted by field
name. Request and correlation ids ride an `AsyncLocalStorage`, so a service five
layers deep logs with both attached and nothing in between has to pass them.
`X-Correlation-Id` is honoured from the client and echoed back; background jobs
open their own context.

**Tests.** 69 cases now: inventory concurrency, coupon caps, ledgers,
permissions, the returns lifecycle, and end-to-end coverage of registration,
sign-in, cart, cash checkout, cancellation, delivery, returns, refunds, gift
cards and loyalty.

---

## 3. Verified, not changed

Checked and found already correct:

- **NoSQL operator injection** — no client object reaches a filter; Joi enforces
  scalars and mongoose casts to the schema type.
- **JWT flow** — signed, verified, invalidated on password change and demotion.
- **Helmet-equivalent headers** — nosniff, frame-deny, referrer policy, HSTS.
- **Pagination** — every paginated endpoint clamps its page size against a
  configured maximum.
- **Graceful shutdown** — drains, then closes the database, with a 15s cap.
- **Global error handling** — one handler, no leaked internals in production.
- **Health checks** — liveness touches nothing external; readiness answers 503.
- **Aggregations** — the reporting pipelines match before they group and match
  on indexed fields.

---

## 4. Remaining manual tasks

**Nothing here has been executed.** No network, so no `npm install`, no test run,
no boot.

1. `npm install && npm run typecheck` — never run against real `@types`.
2. `npm test` — 69 tests written, zero executed. E2E needs a replica set;
   `mongodb-memory-server` provides one and downloads a binary on first run.
3. Place a cash order with no SMTP configured and confirm stock drops once and
   the cart empties.
4. Replay a Stripe webhook and confirm the second delivery is a no-op.
5. Abandon a card checkout; confirm the sweeper releases stock.
6. `docker compose up` and confirm the replica set initiates.
7. Boot with `NODE_ENV=production` and a bad `.env`; confirm it refuses.
8. Decide on the three unbounded list endpoints — adding a default limit would
   break existing clients, so it needs a version or a deliberate change.
9. Add Redis before running more than one instance: the rate limiter, the
   settings cache and the OAuth store are all per-process.

---

## 5. Production readiness

**72 / 100**

| Area | Score | Why |
|---|---|---|
| Correctness of business logic | 85 | The money and stock paths are atomic, capped and tested — on paper |
| Security | 80 | Real holes closed; no refresh-token rotation, no MFA, no secret manager |
| Data integrity | 80 | Conditional updates and unique indexes carry the guarantees; transactions only where a replica set exists |
| Observability | 75 | Structured logs, correlation ids, audit trail; no metrics, no tracing, no error tracker |
| Reliability | 70 | Drains, recovers jobs, health checks; single instance, in-process scheduler, no retry policy on outbound calls |
| Performance | 70 | Indexed, N+1 removed, pagination clamped; no cache layer |
| Testing | 55 | 69 tests covering the right things — **none of which have ever run** |
| Documentation | 90 | 89/89 endpoints, Postman collection, architecture set |
| Operability | 65 | Docker, compose, Nginx, env validation; no CI pipeline, no backups, no runbook |

The score is held down by one thing more than any other: **not a line of this
has been executed.** A suite that has never run is a hypothesis. Run the tests
and, if they pass, this is a low-80s system.

---

## 6. Deployment checklist

### Before the first deploy

- [ ] `npm ci && npm run typecheck && npm test && npm run build`
- [ ] MongoDB is a **replica set** — transactions silently degrade without one,
      and the log says so at boot
- [ ] `SECRET_KEY` is ≥32 random characters, never used in development
- [ ] `ALLOWED_ORIGINS` names the real frontend origin; no `*`
- [ ] `STRIPE_KEY` is live, `STRIPE_WEBHOOK_SECRET` matches the endpoint
- [ ] Cloudinary and SMTP credentials set; send one test email
- [ ] `NODE_ENV=production` — boot once and confirm it refuses a bad config
- [ ] Promote the first admin, then verify a `user` account cannot reach `/admin`
- [ ] Database backups scheduled and a restore rehearsed **before** launch
- [ ] TLS terminating at the load balancer, HSTS confirmed

### First hour after

- [ ] `/health/ready` green from the load balancer
- [ ] A real order end to end, with a real card, refunded afterwards
- [ ] Stripe dashboard shows the webhook delivering 200s
- [ ] Logs are arriving and carry `requestId`
- [ ] Watch the reservation sweeper release an abandoned checkout

### First week

- [ ] Watch p95 latency and the slow query log; add indexes the profiler names
- [ ] Alert on payment success rate, 5xx rate, and queue-free job failures
- [ ] Confirm no stock has gone negative: `db.products.find({availableItems: {$lt: 0}})`
- [ ] Reconcile Stripe payouts against orders for the week
- [ ] Review the audit log for anything unexpected

### Do not deploy without

- [ ] A rollback plan — the previous image tag, and migrations that are
      expand-only
- [ ] Someone who can be reached when it breaks
