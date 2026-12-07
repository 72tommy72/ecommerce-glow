# STUDIO Commerce — Architecture

Design documentation for an enterprise e-commerce platform on NestJS,
PostgreSQL, Prisma, Redis and RabbitMQ.

## What this is, and what it is not

This describes a **target system**, not the code that sits in `../../backend`.
That backend is an Express + MongoDB application serving a single-vendor shop;
it works, and it is what runs today. This document designs the system you would
build when the shop becomes a marketplace with sellers, warehouses, returns and
a finance team asking questions.

Reading it alongside the running code is the point: the gap between the two is
the roadmap. `../../backend/HARDENING.md` tracks which parts of this design have
been retrofitted onto the current stack, and which need the rewrite.

## Contents

| File | Covers |
|---|---|
| [00-overview.md](00-overview.md) | Business goals, actors, journeys, high-level architecture, request flow, boundaries |
| [01-modules.md](01-modules.md) | Every module: purpose, entities, use cases, rules, dependencies |
| [02-data-model.md](02-data-model.md) | Tables, columns, constraints, indexes, relationships |
| [03-business-rules.md](03-business-rules.md) | The rules the system enforces and where they live |
| [04-authorization.md](04-authorization.md) | Roles, permissions, the matrix, scoping |
| [05-api.md](05-api.md) | REST surface, conventions, validation, errors |
| [06-async-cache-search.md](06-async-cache-search.md) | RabbitMQ jobs, Redis strategy, search design |
| [07-payments-orders.md](07-payments-orders.md) | Stripe flow, order lifecycle, notifications |
| [08-cross-cutting.md](08-cross-cutting.md) | Security, performance, monitoring, testing |
| [09-deployment.md](09-deployment.md) | Production topology, Docker, CI/CD, folder structure |
| [10-roadmap.md](10-roadmap.md) | Features worth building once the core is stable |

## The decisions that shape everything else

Ten choices that the rest of the document assumes. Each is defended where it
appears, but they are collected here because they are the ones that are
expensive to reverse.

1. **Modular monolith, not microservices.** One deployable, hard module
   boundaries. Checkout touches cart, inventory, pricing, payment and orders in
   one transaction; distributing that buys network partitions and sagas in
   exchange for nothing a single team needs. The module seams are drawn so that
   extraction stays possible later.
2. **Money is an integer of minor units.** `amount_cents BIGINT` plus a
   `currency` column. Floating point money is a defect waiting for a rounding
   edge case.
3. **Orders snapshot what was bought.** Product name, price, tax rate and
   image are copied onto the order line. Editing a product must never rewrite
   history, and an invoice must reproduce byte-for-byte a year later.
4. **Inventory is reserved, not decremented, at checkout.** A reservation with
   an expiry, released by a job. Decrementing on add-to-cart lets abandoned
   carts starve the shop; decrementing only on payment oversells during the
   payment window.
5. **The payment provider is the source of truth for payment state.** The
   browser redirect is a hint. The webhook is the fact, and it is idempotent
   because it will be delivered more than once.
6. **Domain events leave through an outbox.** Written in the same transaction
   as the state change, relayed to RabbitMQ afterwards. Publishing directly
   from a service means an event that fires for a transaction that rolls back.
7. **Every write endpoint that can create money movement takes an idempotency
   key.** Retries are normal; duplicate orders are not.
8. **Soft delete only where a relation or the law requires it.** Users, orders
   and invoices are retained. A category is deleted outright. Blanket soft
   delete turns every query into a filter you will forget somewhere.
9. **Authorization is permission-based, roles are bundles.** Code checks
   `order:refund`, never `role === 'admin'`. Adding a support tier then costs a
   row, not a search through controllers.
10. **The audit log is append-only and written by the same transaction as the
    change.** A log that can be edited by the actor it records is decoration.
