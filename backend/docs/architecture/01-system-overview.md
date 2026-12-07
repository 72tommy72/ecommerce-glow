# 01 · System Overview

## Business goals

The platform exists to move goods from sellers to buyers and to take a
defensible cut of that transaction. Everything else is in service of four
numbers:

1. **Conversion** — how many sessions end in a paid order. Catalogue quality,
   search relevance, page speed and checkout friction all land here.
2. **Average order value** — driven by recommendations, bundles, free-shipping
   thresholds and coupons.
3. **Fulfilment cost** — driven by inventory accuracy, warehouse routing and
   return rates. A system that promises stock it does not have converts a sale
   into a refund plus a support ticket.
4. **Retention** — repeat purchase rate. Driven by delivery reliability, returns
   that do not feel punitive, and loyalty mechanics.

Two constraints shape most of the design:

- **Money must reconcile.** Every currency movement is an immutable ledger
  entry. A balance is never a mutable column that services increment.
- **Stock must not oversell.** Availability is a reservation problem, not a
  read-then-write on a counter.

## Actors

| Actor | Who they are | What they can do |
|---|---|---|
| **Guest** | Unauthenticated visitor | Browse, search, build a cart, start checkout |
| **Customer** | Registered buyer | Everything a guest can, plus orders, returns, reviews, wallet, addresses |
| **Seller** | Merchant on the marketplace | Manage their own catalogue, stock, orders and payouts — nobody else's |
| **Seller Staff** | Employee of a seller | A subset of seller permissions, scoped to that seller |
| **Support Agent** | Internal | Read any order, issue goodwill credit, act on behalf of a customer within limits |
| **Operations** | Internal | Warehouses, stock transfers, shipment exceptions |
| **Finance** | Internal | Refunds, payouts, reconciliation, tax reports |
| **Admin** | Internal | Platform configuration, roles, catalogue moderation |
| **System** | Jobs, webhooks, schedulers | Acts with no user; every action is still attributed in the audit log |

> **Current implementation — Partial.** Only `admin` and `user` exist. There is
> no seller, support, operations or finance role, and no notion of acting on
> behalf of a customer.

## User journeys

### Buying

```
browse / search
   └─ product page ── add to cart ──┐
                                     ├─ cart (guest cart merges on login)
   recommendations ─────────────────┘
                                     ↓
                              checkout: address → shipping method → payment
                                     ↓
                    stock reserved ── payment intent ── 3DS if required
                                     ↓
                        webhook confirms ── order placed ── reservation committed
                                     ↓
                   picked → packed → shipped → out for delivery → delivered
                                     ↓
                          return window opens → closes
```

The reservation is the important part. Stock is held the moment checkout starts,
released if payment does not complete within the window, and committed only when
the payment webhook confirms. Without it, two customers can pay for the same last
unit and one of them gets an apology instead of a product.

### Returning

```
delivered ── customer opens return ── reason + items
      ↓
  approved (auto within policy, manual outside it)
      ↓
  label issued ── in transit ── received at warehouse
      ↓
  inspected ── restock or write off
      ↓
  refund to original method (or wallet, if the customer chooses)
```

### Selling

```
seller onboards ── KYC ── payout account linked
      ↓
lists products ── moderation queue ── live
      ↓
receives orders ── ships ── platform holds funds
      ↓
payout cycle ── commission deducted ── transfer
```

> **Current implementation — Not built.** Single-vendor: every product belongs to
> the store. Returns exist only as an order status an admin can set, and there is
> no reservation — stock is decremented at order creation.

## High level architecture

```
                    ┌──────────────┐
   browsers ───────►│    Nginx     │  TLS, gzip/brotli, static, rate limit
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │   NestJS     │  modular monolith
                    │              │
                    │  HTTP layer  │  controllers, guards, pipes, interceptors
                    │  Application │  use cases, transactions, orchestration
                    │  Domain      │  entities, rules, no framework imports
                    │  Infra       │  Prisma, Redis, S3, Stripe, mail, queue
                    └──┬────┬───┬──┘
                       │    │   │
        ┌──────────────┘    │   └──────────────┐
        ▼                   ▼                  ▼
  ┌───────────┐      ┌───────────┐      ┌────────────┐
  │ PostgreSQL│      │   Redis   │      │  RabbitMQ  │
  │  primary  │      │  cache    │      │   queues   │
  │ + replica │      │  locks    │      └─────┬──────┘
  └───────────┘      │  sessions │            │
                     └───────────┘      ┌─────▼──────┐
                                        │  workers   │
                                        │  mail, pdf │
                                        │  index,    │
                                        │  webhooks  │
                                        └────────────┘
```

**Why a modular monolith and not microservices.** At this stage the dominant cost
is the distributed transaction, not the deployment. Placing an order touches
inventory, pricing, payment and the order itself; in one process that is a
database transaction, across services it is a saga with compensating actions and
a new class of bugs. Modules communicate through explicit interfaces and own
their tables, so a module can be extracted later when a specific one — search,
notifications — actually needs independent scaling. The seam is designed now; the
split happens when there is a reason.

**Why Redis is not only a cache.** It carries three distinct workloads: cached
reads, distributed locks for stock reservation, and rate-limit counters. These
have different failure tolerances. A cache miss is harmless; a lock failure can
oversell. That argues for separate logical databases and, in production, separate
instances.

## Request flow

A write request, in order:

1. **Nginx** terminates TLS, applies a coarse per-IP limit, forwards.
2. **Guard chain** — authentication resolves the access token to a user and their
   permissions; authorization checks the required permission for the route;
   throttling applies the fine-grained per-user limit.
3. **Validation pipe** — the DTO is validated and coerced. Anything not declared
   is stripped, so an unexpected field can never reach the persistence layer.
4. **Controller** translates HTTP into a use-case call and nothing else. No
   business logic lives here.
5. **Use case** opens a transaction, loads aggregates through repository
   interfaces, applies domain rules, and persists. It publishes domain events but
   does not perform I/O with third parties inside the transaction.
6. **Transaction commits.** Only then are events dispatched to RabbitMQ.
7. **Interceptors** shape the response envelope, attach the correlation id, and
   record latency metrics.
8. **Workers** consume events asynchronously: send the confirmation mail, render
   the invoice, reindex the product, notify the seller.

The rule that keeps this honest: **no external call inside a database
transaction.** Stripe, S3 and SMTP are slow and can fail; holding row locks while
waiting on them turns a third-party hiccup into database contention.

## System boundaries

**Inside the system**

Catalogue, pricing, promotions, cart, checkout orchestration, orders, inventory,
returns, wallet, loyalty, reviews, CMS, notifications, roles, audit.

**Outside, integrated over a contract**

| Boundary | Provider | What we trust it for | What we never delegate |
|---|---|---|---|
| Payments | Stripe | Card data, 3DS, settlement | Order state — we derive it from webhooks we verify |
| Storage | S3 / Cloudinary | Bytes and delivery | Access control decisions |
| Mail / SMS | Provider | Delivery | The record that we intended to send |
| Shipping | Carrier APIs | Labels, tracking | Our own status timeline |
| Search | Postgres FTS, later OpenSearch | Ranking | Availability and price truth |
| Tax | Manual rates, later a tax engine | Rate lookup | The stored rate on the order line |

The pattern in the right column: **we store our own copy of anything that must be
reproducible later.** A tax rate is written onto the order line at purchase time,
not looked up when someone opens an old invoice — the rate may have changed, and
the invoice must not.

**Explicitly out of scope**

Warehouse management beyond stock counts, accounting ledgers beyond what
reconciliation needs, a CRM, and last-mile logistics. Each is a product in its
own right, and each is integrated rather than rebuilt.
