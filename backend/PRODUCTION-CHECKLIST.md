# Production Readiness

Result of the audit, the fixes applied, and what a machine cannot confirm.

---

## Bugs found and fixed

### Critical — these lost money or stock

**Stock and cart were gated on an email being delivered.**
`createOrder` only decremented stock and emptied the cart *inside*
`if (isEmailSent)`. With no SMTP configured — the state this shop is actually
in — every order left stock untouched and the cart full. Compounding it,
cancelling such an order *restored* stock that had never been taken, inflating
inventory with every cancellation. Stock is now taken first and the invoice is
best-effort.

**Stock could go negative and be sold twice.**
`decreaseStock` was an unconditional `$inc` following a separate availability
check. Two concurrent checkouts both passed the check and both decremented. It
is now one conditional atomic update — the database arbitrates, the loser gets
`null`. A test fires fifty concurrent buyers at one unit and asserts exactly
one wins.

**Coupons had no limits at all.**
No usage tracking existed: a code was redeemable by the same customer, and by
everyone, without limit until it expired. Added `maxRedemptions`, `maxPerUser`
and a redemption ledger. The global cap is claimed with a conditional `$inc` so
concurrent checkouts cannot both take the last slot; cancellation returns it.

**The Stripe webhook was not idempotent.**
Stripe redelivers on any timeout or non-2xx. A redelivered `session.expired`
restored the same stock again, every time. Events are now recorded by provider
id under a unique index and duplicates are acknowledged and dropped.

**Stripe would not have charged shipping or tax.**
Wiring the two into the order total without touching the session would have
billed less than the order said. Both are now line items, and the percentage
coupon became a fixed `amount_off` — a percentage would have discounted the
tax and delivery too.

### Security

- **5xx responses echoed internal messages.** A driver error naming a host or a
  query reached the client. Production now returns a fixed sentence; the detail
  goes to the log.
- **Duplicate-key errors leaked the index and the offending value.** Rewritten
  to "that *field* is already taken".
- **A duplicated route surface.** The product router was mounted a second time
  under `/category/:categoryId/product`, exposing every product endpoint again,
  undocumented, called by nothing. Removed.
- **An unvalidated path parameter** on `/product/category/:categoryId` reached
  mongoose raw.
- **Malformed envelopes** — two controllers returned `success: "deleted
  successfully"`, a string where every client expects a boolean, on a `201` for
  a delete.

### Correctness and consistency

- **Response keys were `data`, `result` and `results` interchangeably.**
  Standardised on `data`. `/order` also keeps `results` for the running
  frontend.
- **Missing indexes** on the hottest paths: orders by user and by status,
  products by category, brand, price, rating and sales, users by deletion and
  confirmation state, coupons by code.
- **A demotion left its sessions live** until the token expired. Removing
  permissions now invalidates the user's sessions.

---

## Requested work

| # | Item | State |
|---|---|---|
| 1 | Shipping + tax in checkout | **Done.** Computed server-side, stored on the order, and charged by Stripe |
| 2 | Inventory reservation with expiry and atomic updates | **Done.** Conditional atomic decrement, reservation rows with a TTL, a sweeper, commit on payment |
| 3 | Swagger for every endpoint | **Done.** 89/89 paths, verified by a script that reads the routers |
| 4 | Postman collection | **Done.** 120 requests in 25 folders, generated from the routers, captures the token automatically |
| 5 | Seed scripts | **Partly.** `npm run seed` fills the catalogue. Shipping zones, tax rates and settings are not seeded |
| 6 | Dockerfile + compose | **Done.** Multi-stage, non-root, `dumb-init`, healthcheck; prod and dev compose; a Mongo replica set so transactions work; Nginx |
| 7 | Health checks | **Done.** `/health/live` deliberately touches nothing; `/health/ready` checks the database and answers 503 |
| 8 | Production env validation | **Done.** Production refuses to boot on a missing url, a short or placeholder secret, a localhost database, a test Stripe key, or unset CORS origins |
| 9 | Tests for critical logic | **Partly.** 40 tests across inventory, coupons, ledgers, permissions and returns — all of them concurrency- and money-related. No HTTP-level e2e |

---

## Verified here

Everything below was checked by a script, not by eye:

- 205 TypeScript files parse
- Every relative import resolves and every named import is exported
- Every cross-module service call exists on the target
- Every route that takes input has a validation schema
- Every mutating route is authenticated, except the four that must not be
  (register, login, password reset, webhook)
- 89/89 endpoints appear in Swagger
- No route compares a role name; all authorisation goes through permissions
- No module dependency cycles beyond the four that predate this work
  (auth↔user, category↔product, category↔subCategory, product↔review)

---

## Requires manual verification

**Nothing here has been run.** No network in this environment, so `npm install`
never happened and no test has executed. The list below is what to check, in
the order the risk sits.

### Before trusting anything

- [ ] `npm install && npm run typecheck` — the type checker has never run
      against real `@types`. Expect some to fix.
- [ ] `npm test` — 40 tests written, zero executed. `mongodb-memory-server`
      downloads a binary on first run.
- [ ] `npm run build` then `npm start` — the compiled path is untested.

### The money paths

- [ ] Place a cash order end to end. Confirm stock drops **once** and the cart
      empties even with no SMTP configured.
- [ ] Place a card order, complete it on Stripe, confirm the amount charged
      equals `totalCents` including shipping and tax.
- [ ] Replay the same webhook twice (`stripe events resend <id>`) and confirm
      the second is a no-op.
- [ ] Abandon a card checkout and confirm the sweeper releases the stock within
      the reservation window.
- [ ] Apply a coupon twice with one customer, and exhaust a global cap with
      several.
- [ ] Walk a return from request to refund and confirm restock behaviour
      matches the inspection decision.

### Infrastructure

- [ ] `docker compose up` — the replica set healthcheck initiates `rs0` on
      first boot; confirm it converges and that the API waits for it.
- [ ] Confirm transactions are actually available: the log warns loudly when
      they are not.
- [ ] Send `SIGTERM` to the container and confirm in-flight requests finish.
- [ ] Verify the Nginx webhook location does not buffer or rewrite the body,
      or Stripe signature verification will fail.

### Configuration

- [ ] Set `NODE_ENV=production` with a deliberately bad `.env` and confirm the
      process refuses to start.
- [ ] Confirm `ALLOWED_ORIGINS`, `FRONTEND_URL` and the Cloudinary keys are set
      for the real domain.
- [ ] Rotate `SECRET_KEY` off any value used in development — every existing
      token becomes invalid, which is the point.

---

## Known gaps, deliberately

- **No Redis.** The rate limiter and the settings cache are per instance, so
  limits and staleness multiply with replicas. Single instance is correct
  today; more than one needs Redis first.
- **No broker.** Emails send inline, so a slow mailbox is a slow request. The
  scheduler is an in-process timer.
- **Refresh tokens.** Still a single long-lived JWT. Splitting it needs the
  frontend to change with it.
- **No HTTP-level tests.** The service layer is covered; controllers, guards
  and validation pipes are not.
- **The frontend calls none of the new modules.** Returns, settings, shipping,
  tax, loyalty, wallet, gift cards, search and reports have no screens.
