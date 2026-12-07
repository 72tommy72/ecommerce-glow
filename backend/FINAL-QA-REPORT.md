# Final QA Report

## 0. Execution status — read this first

**Step 1 could not be performed.** The npm registry is blocked by this
environment's egress proxy. This was tested, not assumed:

```
$ npm ping
npm error 403 ... on a server you do not have access to

$ curl -sI https://registry.npmjs.org/ms
HTTP/2 403
x-deny-reason: host_not_allowed
```

So the following were **NOT EXECUTED**, and nothing in this report claims
otherwise:

| Command | Status |
|---|---|
| `npm install` / `npm ci` | ❌ not executed — registry blocked |
| `npm run build` | ❌ not executed — requires dependencies |
| `npm run typecheck` | ❌ not executed — requires `@types` |
| `npm run lint` | ❌ not executed — no linter installed, and none could be |
| `npm test` (unit) | ❌ not executed |
| `npm test` (e2e) | ❌ not executed |
| `npm start` | ❌ not executed |
| Live API testing (Steps 2–3) | ❌ not executed — no running server |
| Live security testing (Step 4) | ❌ not executed |
| Load / performance testing (Step 5) | ❌ not executed |

Everything below is therefore split into three honest categories:

- **Verified by execution** — a command ran and produced this result.
- **Verified by static analysis** — a script read the code and proved a
  property about it.
- **Not verified** — reasoned about, not proven.

### Commands that *were* executed

| Command | Result |
|---|---|
| `npm ping`, `npm view`, `npm install ms` | ❌ 403, `host_not_allowed` — proves the block |
| TypeScript parser over `src/`, `test/`, `docs/` | ✅ 182 + 9 + 18 files, no syntax errors |
| Import resolution + export existence script | ✅ every relative import resolves, every named import exists |
| Cross-module service call script | ✅ every `xService.method()` exists on its target |
| Route ↔ Swagger coverage script | ✅ 89/89 |
| Route ↔ test-call script | ✅ all 21 routes the tests hit exist |
| Schema ↔ test-payload comparison | ✅ every fixture satisfies its schema and model |
| Dead export, unused dependency, N+1, injection, leak scans | see findings below |

---

## 1. Issues found this phase

Static analysis found nine. Three are serious.

### Critical

**1. The password policy was actively harmful.**
`/^[a-zA-Z0-9]{3,30}$/` — a **three-character** password was acceptable, and
**symbols were forbidden**, which pushes every user toward the weakest string
the rule permits. The rule was duplicated in two modules.

This also meant the entire E2E suite would have failed on its first request,
since every fixture password contains a symbol. Static tracing caught what a
test run would have — which is the whole reason for tracing when you cannot run.

**2. CORS reflected any origin with credentials.**
With `ALLOWED_ORIGINS=*` the middleware echoed the caller's own origin *and* set
`Allow-Credentials: true` — the combination the spec forbids `*` with
credentials to prevent. Any website could make authenticated cross-origin
requests on behalf of a signed-in visitor.

**3. File uploads accepted any type at any size.**
`fileUpload()` is called with no arguments everywhere, and with no argument the
mime filter was skipped entirely. A script-bearing `.svg` would be accepted,
stored, and served from a trusted domain. No size limit either.

### Significant

**4. Validation discarded its own output.** Joi validated a *copy* and used only
`error`. Every `.trim()`, `.lowercase()`, `.uppercase()` and numeric coercion in
every schema across the codebase was computed and thrown away — services
received the raw strings the client sent.

**5. The OAuth request-token store leaked.** Entries were removed only when a
handshake completed. A visitor who starts a Twitter login and closes the tab
left a row behind for the life of the process.

**6. N+1 on the two hottest paths.** Checkout fetched one product per cart line
sequentially; the cart did the same on every read.

**7. Login returned the JWT in `message`** — the field every other endpoint uses
for human-readable text.

### Minor

**8. Shorthand response properties escaped the earlier envelope
normalisation.** `{ success: true, result }` looks nothing like `result:` to a
regex, so two endpoints kept the old key.

**9. Credential rate limiting keyed on IP alone**, defeated by a botnet
spreading one password across many addresses. No CSP header. Multer errors
surfaced as 500s. Three dead exports.

---

## 2. Issues fixed

All nine.

- **Password policy** — a length floor of 8, a ceiling of 128, and no
  composition rule, in both modules. Sign-in validates loosely on purpose:
  enforcing the current policy at login would lock out every account created
  under an older one, and would disclose the policy before authentication.
- **CORS** — credentials are offered only to an explicitly named origin. A
  wildcard answers `*` and withholds credentials. Production refuses to boot
  with a wildcard configured.
- **Uploads** — the allowlist defaults to images, 5 MB and file/field counts are
  capped, multer errors map to 400. The residual limitation is documented in the
  code: `mimetype` is what the client claimed, not what the bytes are.
- **Validation** — the sanitised value is written back onto `req.body`, so the
  declarations in every schema finally take effect. `req.params` and `req.query`
  are left alone because they are getter-backed in Express 5.
- **OAuth store** — swept on a timer and on write, and capped.
- **N+1** — both loops became one `$in` query with an in-memory index.
- **Login** — returns `token` and `data.token`; `message` retained and marked
  deprecated so the deployed frontend keeps working.
- **Response envelope** — the two shorthand cases converged on `data`.
- **Rate limiting** keys on IP *and* the identifier being tried; **CSP** added
  with the Swagger route exempted; dead code removed.

---

## 3. Verified by static analysis

| Check | Result |
|---|---|
| Syntax across `src`, `test`, `docs` | ✅ 209 files parse |
| Relative imports resolve; named imports exist | ✅ |
| Cross-module service calls exist on the target | ✅ |
| Swagger coverage | ✅ 89/89 |
| Environment variables used vs documented | ✅ 32/32, none missing, none stale |
| Unused production dependencies | ✅ none (23/23 referenced) |
| Dead exports | ✅ none remain |
| Mass assignment | ✅ blocked — Joi rejects unknown keys, and every update schema lists its fields |
| NoSQL operator injection | ✅ no client object reaches a filter; Joi enforces scalars, mongoose casts |
| IDOR | ✅ every user-scoped read filters by owner; the two `req.body.userId` uses are permission-gated admin adjustments |
| Path traversal | ✅ the only filesystem path is `tmpdir/invoices/<ObjectId>.pdf`, and the id is cast before it gets there |
| Every route the tests call exists | ✅ 21/21 |
| Every test fixture satisfies its schema and model | ✅ |
| Test assertions match controller response shapes | ✅ after fixing the two shorthand cases |

## 4. Not verified

Everything that needs a running process:

- That the code **compiles**. `tsc` has never seen real `@types`.
- That **any test passes**. 69 exist; 0 have run.
- That the server **starts**.
- Actual HTTP behaviour: status codes, guards, transactions, Stripe.
- Query plans, index usage, memory behaviour under load.
- Whether `mongodb-memory-server` can obtain a replica set here.

---

## 5. Test and coverage summary

**Written: 69 cases. Executed: 0. Coverage: unmeasured.**

| Suite | Cases | Covers |
|---|---|---|
| `unit/inventory` | 12 | Atomic decrement, 50-way concurrent contention, reservation lifecycle, double-sweep safety |
| `unit/coupon` | 8 | Caps per user and globally, concurrent cap enforcement, release on cancellation |
| `unit/ledger` | 9 | Balance-as-sum, overdraft refusal, idempotent credits, accrual once per order |
| `unit/permissions` | 6 | Role bundles, and specifically that catalogue staff cannot refund |
| `unit/returns` | 11 | Window, quantity caps, lifecycle order, restock vs write-off |
| `e2e/checkout` | 15 | Register → confirm → login → cart → cash order → cancel → deliver, plus authorisation boundaries |
| `e2e/money` | 8 | Returns to refund, gift card issue/redeem, loyalty on delivery |

The three flows you listed that are **not** covered: Stripe payment, failed
payment and payment retry. All three need Stripe's test mode and a webhook
tunnel; they cannot be simulated honestly without them.

---

## 6. Production readiness

**68 / 100** — down from the 72 I gave last phase, and the drop is the point.

That number was based on the same unrun test suite. This phase then found a
password rule that would have failed every one of those tests on its first
request, plus a CORS hole and an open upload path. The code is better now; my
confidence in *unexecuted* work should be lower, not higher.

| Area | Score |
|---|---|
| Business logic correctness | 85 |
| Security | 82 |
| Data integrity | 80 |
| Documentation | 92 |
| Observability | 75 |
| Reliability | 70 |
| Performance | 72 |
| Operability | 65 |
| **Testing** | **40** |

Testing dominates. A suite that has never run is a hypothesis about the code,
not a statement about it. Run it and, if it passes, this is a low-80s system on
the same day.

---

## 7. Remaining manual verification

In order.

1. `npm install` — on a machine with a registry.
2. `npm run typecheck` — expect real errors; nothing has met `@types` yet.
3. `npm test` — expect failures. Read them; several will be my fixtures, not the
   code.
4. `npm run build && npm start`.
5. Cash order with **no SMTP configured**: stock drops once, cart empties.
6. Card order via Stripe test mode; confirm the charge equals `totalCents`
   including shipping and tax.
7. `stripe events resend <id>` — the second delivery must be a no-op.
8. Abandon a card checkout; the sweeper releases the stock.
9. `docker compose up`; the replica set initiates and the API waits for it.
10. `NODE_ENV=production` with a deliberately bad `.env` — it must refuse to
    start.
11. `db.products.find({ availableItems: { $lt: 0 } })` after load — must be
    empty.
12. Decide on the three unbounded list endpoints (categories, subcategories,
    coupons). Adding a default limit breaks existing clients.
13. Add Redis before a second instance: the rate limiter, the settings cache and
    the OAuth store are all per-process.
