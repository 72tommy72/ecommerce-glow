# 00 — System Overview

## Business goals

The platform exists to sell physical goods online and to keep selling them as
the operation grows past the point where one person can hold it in their head.
Concretely it has to:

- **Take money reliably.** Every payment either results in an order or a
  refund, and the books balance. This is the only requirement with no
  acceptable failure rate.
- **Never oversell.** Selling stock that does not exist costs a refund, a
  support ticket and a customer. Availability must be truthful under
  concurrency, not just on average.
- **Survive catalogue growth.** Ten thousand SKUs across many sellers must
  still return a filtered search page in under 200 ms.
- **Let non-engineers operate it.** Pricing, stock, content, promotions and
  refunds are handled by staff through an admin surface, not by a developer
  through a database client.
- **Answer questions after the fact.** Who changed this price, why did that
  refund happen, what did this customer actually see when they bought. If the
  system cannot answer these, finance and support fill the gap with guesswork.
- **Open to third-party sellers** without rebuilding the core. Ownership,
  payouts and order splitting are designed in from the start even when the
  first release is single-vendor.

Explicit non-goals: real-time bidding, auctions, digital-only delivery,
same-day logistics routing. Each would pull the design in a direction that
costs the goals above.

## Actors

| Actor | Who they are | What they need from the system |
|---|---|---|
| **Guest** | Unauthenticated visitor | Browse, search, build a cart, start checkout |
| **Customer** | Registered buyer | Orders, addresses, returns, reviews, wallet, loyalty |
| **Seller** | Third-party merchant | Own catalogue, own stock, own orders, payouts, no visibility into anyone else's |
| **Seller staff** | Employee of a seller | Scoped subset of the seller's permissions |
| **Support agent** | Customer service | Read any order, issue refunds up to a limit, cannot touch catalogue or users |
| **Catalogue manager** | Merchandising | Products, categories, brands, content. No access to money |
| **Finance** | Accounting | Payments, refunds, payouts, reports. Read-only on everything else |
| **Admin** | Operations owner | Everything, including role assignment |
| **System** | Jobs and webhooks | Acts without a user; every action still attributed in the audit log |

The distinction between support, catalogue and finance matters more than it
looks. A single `admin` flag means the person who edits product descriptions
can also issue refunds — which is how internal fraud happens, and why the
permission model in [04](04-authorization.md) is not over-engineering.

## User journeys

### Discovery to purchase

A guest lands on a category or a search result. Filters narrow by price,
brand, rating and attributes; the facet counts come from the search index, not
from the database. Opening a product shows price, availability, reviews and
delivery estimate — availability is the *sellable* quantity, which is stock
minus active reservations.

Adding to the cart requires no account. The cart lives in Redis keyed by a
guest token, and is merged into the customer's cart on login rather than
replacing it — a customer who added items on their phone and then signed in on
a laptop expects both.

Checkout collects an address, computes shipping and tax for that address,
applies any coupon, and creates an **order in `pending` with a stock
reservation** before touching the payment provider. The customer is redirected
to the provider. When the webhook confirms payment the order moves to `paid`,
the reservation converts into a decrement, and the confirmation is queued.

If payment fails or the customer abandons, the reservation expires on its own
and the order is cancelled by a job. Nothing is left half-committed.

### After purchase

The customer sees the order and its status timeline. Support and the seller see
the same timeline from their own surfaces — one source of truth, three
audiences. Delivery updates arrive by webhook from the carrier and append to
the timeline.

A return is a request, not an action: the customer opens one against specific
order lines with a reason, an agent approves or rejects it, the goods come
back, and only then does the refund fire. Splitting request from refund is what
lets the money side stay reconcilable.

### Seller

A seller onboards, is verified, and gets a scoped console: their products,
their stock, their orders, their payouts. An order containing items from three
sellers is one order to the customer and three fulfilment groups internally.
Payouts are computed per seller from delivered, non-returned lines minus
commission.

### Staff

Catalogue managers work the product and content surfaces. Support works orders
and returns. Finance reads payments and reports. Admin assigns roles and is the
only actor who can change what another actor is allowed to do — recorded in the
audit log without exception.

## High-level architecture

```
                    ┌──────────────┐
   browser ────────▶│    Nginx     │  TLS, gzip/brotli, static, rate limit
   mobile  ────────▶└──────┬───────┘
                           │
                    ┌──────▼───────────────────────────────┐
                    │        NestJS application            │
                    │                                      │
                    │  interface   controllers, guards,    │
                    │              pipes, serializers      │
                    │  ───────────────────────────────     │
                    │  application use cases, ports,       │
                    │              transactions            │
                    │  ───────────────────────────────     │
                    │  domain      entities, value objects,│
                    │              invariants, events      │
                    │  ───────────────────────────────     │
                    │  infrastructure  Prisma, Redis,      │
                    │              Stripe, S3, AMQP        │
                    └───┬──────────┬──────────┬────────────┘
                        │          │          │
             ┌──────────▼──┐  ┌────▼────┐  ┌──▼─────────┐
             │ PostgreSQL  │  │  Redis  │  │  RabbitMQ  │
             │  (truth)    │  │ (cache, │  │  (work)    │
             └─────────────┘  │ session,│  └──┬─────────┘
                              │  locks) │     │
                              └─────────┘  ┌──▼──────────┐
                                           │   Workers    │
                                           │ same image,  │
                                           │ no HTTP      │
                                           └──┬───────────┘
                                              │
                              ┌───────────────┼───────────────┐
                         ┌────▼────┐    ┌─────▼────┐   ┌──────▼─────┐
                         │ Stripe  │    │ S3 / CDN │   │ Search     │
                         │         │    │          │   │ index      │
                         └─────────┘    └──────────┘   └────────────┘
```

Workers run the same container image with a different entrypoint. They share
the domain layer, which is why a job and a controller cannot drift apart in
what a "cancelled order" means.

### Why a modular monolith

Microservices are commonly adopted for the wrong reason: to enforce module
boundaries that discipline could have enforced for free, at the cost of network
calls, distributed transactions and an operations burden that a small team
absorbs badly.

Checkout alone reads the cart, prices the lines, validates the coupon,
reserves stock, creates the order and records a payment intent. In one process
that is a database transaction. Across five services it is a saga with
compensating actions for every step, and a new class of bug — partial failure —
that did not exist before.

The monolith is *modular*: every module owns its tables, exposes a service
interface, and may not import another module's repository. Cross-module reads go
through the owning module's service; cross-module writes go through events. That
discipline is what makes extraction possible later, when a specific module
genuinely needs independent scaling — search and media processing being the
usual first candidates.

## Request flow

A write request, end to end:

1. **Nginx** terminates TLS, rejects oversized bodies, applies a coarse IP rate
   limit, forwards with `X-Request-Id`.
2. **Global middleware** attaches the request id to the async context so every
   log line and every audit row carries it.
3. **Guards** run in order: authentication resolves the access token to a user,
   then authorization checks the required permission, then resource scoping
   checks that this seller owns this product. Failing early keeps expensive
   work out of unauthorised requests.
4. **Validation pipe** parses the body into a DTO. Anything not declared is
   stripped, not ignored — an unknown field is a client bug or an attack.
5. **Controller** translates HTTP into a use-case call and nothing else. No
   business logic reaches this layer.
6. **Use case** opens a transaction, loads aggregates through repository ports,
   enforces invariants in the domain layer, writes state and appends to the
   outbox, then commits.
7. **Outbox relay** picks up committed events and publishes to RabbitMQ.
   Consumers send mail, reindex, recompute analytics.
8. **Interceptor** serialises the response, strips anything the caller is not
   allowed to see, and emits latency metrics.

The ordering has a purpose: nothing outside the transaction observes a state
that the transaction might roll back.

## System boundaries

**Inside** — identity, catalogue, pricing, promotions, cart, checkout, orders,
inventory, returns, content, and the read models that serve them.

**Outside, integrated** — payment (Stripe), object storage (S3/Cloudinary),
email/SMS/push providers, carriers, search engine, error tracking.

**Outside, deliberately** — accounting ledger, warehouse management, tax
determination for complex jurisdictions, fraud scoring. Each is a product in
its own right. The system integrates through an interface with a local fallback
so it stays operable when the vendor is down or unbought.

**Trust boundaries** — three, and every one is enforced server-side:

- Browser to API: nothing from the client is trusted. Prices, discounts,
  totals and availability are recomputed server-side at checkout even though
  the client already displayed them.
- API to provider webhooks: signature-verified, replay-safe, idempotent.
  A webhook endpoint is a public write endpoint with a friendly name.
- Application to database: parameterised queries only, least-privilege
  credentials, migrations applied by a separate role from the runtime one.
