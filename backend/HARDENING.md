# Backend Hardening

What has been retrofitted from `../docs/architecture` onto the running
Express + MongoDB backend, and what is still only in the design.

The architecture document targets NestJS, PostgreSQL and Prisma. Some of it is
stack-independent and lands here directly; some of it does not, and this file
is where that distinction lives.

## Done

### Permissions replace roles

`src/shared/permissions.ts` defines a permission catalogue and the role bundles
that grant it. `requirePermission()` guards routes; **no route and no service
compares a role name any more.**

Roles are now `admin`, `catalogue`, `support`, `finance`, `user`. The split is
the point: with a single admin flag, whoever edits product copy can also refund
to their own card.

| Role | Holds | Denied |
|---|---|---|
| `catalogue` | products, categories, brands, content, review moderation, stock | anything touching money or users |
| `support` | read any order, change status, cancel, decide returns, read users | catalogue, pricing, roles |
| `finance` | read orders and payments, refunds, reports, audit log, read coupons | every write outside money |
| `admin` | everything, including `role:assign` | — |
| `user` | own resources only | every `.any` permission |

Twenty-eight guarded routes were migrated. Four role comparisons buried in
services — order read, review delete, draft post visibility, session
invalidation on demotion — were migrated too, which is where the real leaks
were.

A demotion now invalidates the demoted user's sessions immediately rather than
waiting for the token to expire.

### Audit log

`GET /audit`, readable with `audit:read` (finance and admin). There is no write
endpoint: rows are written by services as part of the action they describe.

Recorded today: role changes, order status changes, review moderation. Each row
carries actor, role, before, after, reason, ip, user agent and request id.

Two deliberate choices:

- **Audit writes swallow their own errors.** A failing audit insert must not
  roll back the business action it was describing. Failures are logged loudly
  instead.
- **Credentials are scrubbed by name fragment**, not by an exact denylist, so a
  field named `resetToken` added next month is still redacted.

### Request ids

Every request carries `X-Request-Id`, honouring the value from a proxy when
present. It reaches the audit row, which is what lets a log line and an audit
entry be joined.

### Health probes

`GET /health/live` answers only whether the process is up — it touches nothing
external on purpose, because a liveness probe that checks the database restarts
every pod when the database has a slow minute.

`GET /health/ready` checks the database and answers 503 when it cannot serve.

### Settings

`GET/PATCH/DELETE /settings`. Defaults ship in code and a stored row overrides
one; deleting the row restores the default. Return windows, free-shipping
thresholds, reservation minutes and loyalty rates now live here instead of
being constants.

The cache is in-process, which is correct for one instance and wrong for
several — a second instance serves a stale value for up to a minute. Documented
rather than hidden; moving it to Redis is one file.

### Tax

Classes and rates, resolved by destination with the most specific match
winning. **The resolved rate is stored on the line**, because rates change and
an invoice must not. Tax-inclusive pricing extracts the tax rather than adding
it — charging on top would tax the tax.

### Shipping

Zones, methods and rates. Flat or per-kilo pricing, free-shipping thresholds
per method and globally, and a public `GET /shipping/quote` so the cart can
show delivery before sign-in. No matching zone returns an empty list, which the
caller must read as "we do not ship there" rather than "shipping is free".

### Returns

The gap that mattered most. `requested → approved → received → inspected →
refunded`, with `rejected` reachable from three of those.

- Only delivered orders, only inside the window from settings, and quantities
  capped by what is left after earlier requests — a customer cannot open three
  requests for the same single item.
- **Inspection decides per item** whether goods are restocked or written off.
  Restocking blindly is how damaged stock gets resold.
- Refund is a separate permission from deciding the return. Support decides;
  finance moves money.
- The refund records a provider reference rather than calling Stripe, so two
  systems do not both believe they own the money movement.

### Notifications

One module decides who to tell and how. Order status changes now dispatch from
the order controller instead of each service mailing directly.

Templates carry a kind: transactional ignores marketing opt-out, marketing
never does. Every send is logged with its delivery status, because "did they
get it" is asked constantly. Dispatch never throws — a failed notification must
not roll back the order it was announcing.

### Loyalty, wallet, gift cards

Three ledgers, one shape: balance is the sum of immutable rows, never a
counter. A counter drifts the first time a write half-fails and never heals.

- Points accrue on **delivery**, not payment — awarding earlier lets a customer
  earn, spend, then return the order. One accrual per order is enforced by a
  unique index, not by a check two concurrent webhooks would both pass.
- Wallet credits take an optional reference that is unique, so a retried refund
  webhook credits once.
- Gift card codes are **hashed at rest** and shown exactly once. A leaked
  database should not be spendable. Both lookup endpoints are rate limited,
  because a bearer instrument with no throttle is a brute-force surface with
  money behind it.

### Search

`GET /search` with filters, sorting, facet counts and a price range, plus
`GET /search/suggest`. Backed by a weighted text index — name above
description above slug.

Facet counts exclude their own dimension, which is what keeps "Lighting (12)"
visible after Lighting is selected.

### Reports and recommendations

`GET /report/sales` with a period-over-period comparison, plus top products,
customers and categories. Empty days are filled in the series, because a chart
with gaps lies about the shape of a trend.

`GET /report/also-bought/:productId` is co-purchase counts from order lines — a
`GROUP BY`, not a model. That captures most of the value of a recommender for
none of the complexity.

## Not done, and why

| From the design | Status |
|---|---|
| **Refresh tokens** | The design's access/refresh split needs the frontend to change with it. Backend-only work would break the running client. |
| **Inventory reservations** | Stock still decrements on order rather than reserving with an expiry. Correct under low concurrency, wrong under load. The module exists in the design; the code does not. |
| **Checkout integration** | Shipping and tax are computed and exposed, but `createOrder` does not yet add them to the total. Wiring that changes what customers are charged, so it is a deliberate separate step. |
| **Warehouses** | Only meaningful with more than one location. |
| **Sellers / marketplace** | Invasive rather than additive: ownership on every product, order splitting, payouts. Its own phase. |
| **Outbox and RabbitMQ** | No broker in this stack. Emails are sent inline, which means a slow mailbox is a slow request. |
| **Redis** | No cache layer. The rate limiter counts in process memory, so limits are per-instance. |
| **Cursor pagination** | Offset only. Fine for admin tables, wrong for customer-facing lists at depth. |
| **Sellers, warehouses, wallet, loyalty, gift cards** | Need a business model this shop does not have. |

## Known inconsistencies

**Roles in the admin UI.** The user table offers only `user` and `admin`. The
API accepts five. The three new roles are assignable through the API only until
the frontend catches up.

**Nothing in the frontend calls the new modules.** Returns, settings, shipping,
tax, loyalty, wallet, gift cards, search, reports and notifications are all
reachable and documented, with no screens behind them. That was the instruction
— backend only — but it means the surface is untested from a browser.

**Totals still exclude shipping and tax.** Both engines work and both are
queryable; `createOrder` has not been changed to apply them, so an order total
is still subtotal minus discount.
