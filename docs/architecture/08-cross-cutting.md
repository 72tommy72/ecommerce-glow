# 08 — Security, Performance, Monitoring, Testing

## Security

### Tokens

Access tokens are JWTs, 15 minutes, signed RS256, carrying `sub`, `tokenVersion`
and nothing else. Permissions are **not** in the token — a revoked permission
that stays live until expiry is a hole with a timer on it.

Refresh tokens are opaque random strings, 30 days, stored hashed, single-use,
rotated on every refresh, grouped into a family. Presenting a consumed token
means it was stolen: revoke the family and force re-authentication. This is the
only cheap mechanism that detects theft rather than merely limiting its
duration.

Delivery: access token in memory on the client, refresh token in an httpOnly,
Secure, SameSite=Strict cookie. `localStorage` is readable by any script that
gets injected, which is precisely the scenario the token is supposed to survive.

`tokenVersion` on the user row increments on password change, email change and
"log out everywhere", invalidating every outstanding access token without
maintaining a blacklist.

### Rate limiting

Layered, because each layer catches what the next cannot:

| Scope | Limit | Purpose |
|---|---|---|
| Nginx per IP | 100 r/s burst 200 | Volumetric |
| Global per IP | 1000 / 15 min | Scraping |
| Login per IP + per email | 5 / 15 min | Credential stuffing |
| Register, reset, resend | 3 / hour | Enumeration and mail abuse |
| Checkout per user | 10 / hour | Card testing |
| Contact and review | 5 / hour | Spam |
| Search | 60 / min | Expensive queries |

Keyed in Redis so limits hold across instances. Limiting per email *and* per IP
on login matters: per-IP alone is defeated by a botnet, per-email alone by
spraying one password across many accounts.

### Headers and the browser

Helmet with a real CSP — `default-src 'self'`, no `unsafe-inline`, an explicit
allowlist for Stripe and the CDN. HSTS with preload. `X-Content-Type-Options`,
`X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.

CORS with an explicit origin allowlist, credentials enabled only for those
origins, and no wildcard reflection — reflecting `Origin` with
`Allow-Credentials` is equivalent to having no CORS at all.

CSRF is handled structurally: the API is stateless with bearer access tokens,
so the only cookie-authenticated route is `/auth/refresh`, which carries a
double-submit token and `SameSite=Strict`.

### Injection and output

SQL injection is prevented by Prisma's parameterisation; the exceptions are raw
queries, which are reviewed individually and never interpolate user input.
XSS is prevented by treating all rendered content as untrusted — HTML is
sanitised on write with an allowlist for rich text fields, and escaped on
output regardless. NoSQL-style operator injection does not apply, but the same
habit — never pass a client object straight into a query filter — does.

File uploads: mime sniffed from content rather than trusted from the header,
extension whitelist, size cap, stored under a generated key with no
user-controlled path, served from a separate origin so a stored HTML file
cannot execute against the app's origin.

### Secrets and data

Secrets come from a manager (AWS Secrets Manager, Vault) at boot, never from a
committed file. Rotation is scheduled and the application re-reads without a
deploy. `.env` exists for local development only.

At rest: full-disk encryption plus column-level encryption for the few fields
that warrant it — MFA secrets, gift card codes, seller bank details. Passwords
are argon2id. Tokens are SHA-256. PII is redacted from logs by a serialiser
allowlist rather than a denylist, because a denylist misses the field added
next month.

### Audit

Every action touching money, permissions or customer data writes an append-only
row with actor, action, resource, before, after, ip, user agent and request id —
in the same transaction as the change. The application database role holds
INSERT and SELECT on that table and nothing else.

## Performance

**Pagination.** Cursor for customer-facing lists, offset for admin tables. Deep
offset pagination (`OFFSET 50000`) makes Postgres walk every skipped row;
cursor pagination is an index seek regardless of depth.

**Indexes.** Every foreign key. Every column in a `WHERE` on a hot path.
Composite indexes ordered by selectivity, matching the query's leading columns.
Partial indexes for the common filtered case — `WHERE deleted_at IS NULL`,
`WHERE status = 'active'`. Covering indexes where an index-only scan removes a
heap fetch. And periodically, `pg_stat_user_indexes` to delete the ones nothing
uses, because an unused index still costs every write.

**N+1** is the default failure mode of an ORM. Prisma's `include` and a dataloader
for the graph-shaped reads; a test that counts queries on the three hottest
endpoints and fails the build when the count grows.

**Read replicas** for reports and analytics. The dashboard aggregate that takes
eight seconds must not compete with checkout for connections.

**Connection pooling** through PgBouncer in transaction mode. Postgres handles a
few hundred connections badly, and every Node instance holding a pool multiplies
quickly.

**Payloads.** Brotli/gzip at Nginx. Sparse fieldsets. `ETag` and
`Cache-Control` on catalogue reads so a repeat view is a 304.

**Images** are the largest cost on a product page: resized derivatives, AVIF and
WebP with a JPEG fallback, `srcset` for density, lazy loading below the fold,
served from a CDN. Done properly this is worth more to perceived speed than any
database tuning.

## Monitoring

**Metrics** — Prometheus scraping request rate, latency histogram (p50, p95,
p99 — averages hide the outage), error rate by code, queue depth and consumer
lag, database pool saturation, cache hit ratio, and the business metrics that
actually indicate an outage: orders per minute, payment success rate, checkout
completion rate. A drop in orders per minute finds a broken deploy faster than
any technical alert.

**Dashboards** — Grafana. One overview for on-call, one per subsystem for
diagnosis. If it takes more than two clicks to answer "is checkout working",
the dashboard is decoration.

**Errors** — Sentry with release tagging, source maps and the request id
attached so a stack trace joins to the logs.

**Logs** — structured JSON, one line per event, request id on every line,
PII redacted by allowlist. Levels used honestly: `error` means a human should
look, and a log that cries wolf gets muted within a week.

**Health** — `/health/live` answers only "the process is up" (never touch the
database, or a slow query restarts your pods). `/health/ready` checks database,
Redis and broker and is what the load balancer reads.

**Alerts** — on symptoms, not causes. Payment success rate below 95% for five
minutes; p99 latency above 2s; queue depth growing for ten minutes; DLQ
non-empty; disk above 80%; certificate expiring within 14 days. High CPU is not
an alert, it is a data point.

## Testing

A pyramid, weighted to where defects are cheapest to find.

**Unit** — the domain layer, with no database and no mocks beyond value inputs.
Pricing, discount stacking, tax resolution, the order transition table,
inventory arithmetic. These are pure functions over data and they are where the
subtle money bugs live. Target: high coverage here specifically, not globally.

**Integration** — use cases against a real Postgres in a container, not against
mocks. A mocked repository proves your mock behaves; a real one catches the
constraint you forgot, the cascade that fired, the transaction that did not
roll back. Each test runs in a transaction that is rolled back after.

**E2E** — the flows that must never break, through HTTP against a running
stack: register → verify → login; browse → cart → checkout → webhook → paid;
cancel and refund; return end to end; seller publishes and is purchased from.
Fewer than twenty of these, all of them meaningful.

**What gets mocked** — external providers only, at the port boundary, with
recorded fixtures from real responses. Stripe's own test mode is used for the
payment e2e because the webhook signature and the event shapes are exactly what
break.

**Load** — k6 against checkout and search before each significant release,
with a specific concurrency test that hammers the last unit of stock from
fifty clients simultaneously and asserts exactly one order succeeds. That test
is worth more than the rest of the suite for confidence in the inventory model.

**In CI** — unit and integration on every push; e2e on merge to main; load
weekly. The build fails on a coverage drop in the domain layer, on a new N+1 in
the query-count test, and on a high-severity dependency advisory.
