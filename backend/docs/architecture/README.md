# STUDIO — Platform Architecture

Target architecture for a production e-commerce platform: **NestJS · PostgreSQL ·
Prisma · Redis · RabbitMQ · S3 · Stripe**, built as a modular monolith with clean
architecture boundaries.

## Read this first

**This document describes a target system, not the code in this repository.**

The running backend is Express + MongoDB + Mongoose. It implements a working
single-vendor store: catalogue, cart, orders, Stripe payments, coupons, reviews,
an admin console and a journal. This document describes where that system would
go if it had to serve a marketplace at scale, and it deliberately assumes a
different stack.

The two are kept side by side on purpose. Every section marks how the current
implementation compares:

- **Implemented** — exists today and behaves as described.
- **Partial** — exists in a simpler form; the gap is stated.
- **Not built** — design only.

That makes the document double as the backlog for hardening the current system,
so the architecture and the roadmap stay the same artifact instead of drifting
apart.

## Sections

| # | Section | Covers |
|---|---|---|
| 01 | [System Overview](./01-system-overview.md) | Business goals, actors, journeys, request flow, boundaries |
| 02 | [Modules](./02-modules.md) | Every module: purpose, entities, rules, dependencies, APIs |
| 03 | [Database Design](./03-database.md) | Tables, columns, constraints, indexes, cascade rules |
| 04 | [Entity Relationships](./04-er-diagram.md) | 1:1, 1:N and N:M across the schema |
| 05 | [Business Rules](./05-business-rules.md) | The rules the system must never violate |
| 06 | [Authorization](./06-authorization.md) | Roles, permissions, the permission matrix |
| 07 | [API Design](./07-api-design.md) | Endpoints, payloads, status codes, error shapes |
| 08 | [Validation](./08-validation.md) | Per-endpoint validation rules |
| 09 | [Background Jobs](./09-background-jobs.md) | Queues, consumers, retries, idempotency |
| 10 | [Caching](./10-caching.md) | What is cached, TTLs, invalidation |
| 11 | [Search](./11-search.md) | Filtering, sorting, facets, suggestions |
| 12 | [Payment Flow](./12-payments.md) | Payment intents, webhooks, refunds, failure paths |
| 13 | [Order Lifecycle](./13-order-lifecycle.md) | States and the transitions between them |
| 14 | [Notifications](./14-notifications.md) | Email, SMS, push, in-app |
| 15 | [Security](./15-security.md) | Tokens, rate limits, headers, injection, secrets |
| 16 | [Performance](./16-performance.md) | Pagination, indexes, compression, pooling |
| 17 | [Monitoring](./17-monitoring.md) | Metrics, tracing, logging, health |
| 18 | [Testing](./18-testing.md) | Unit, integration, e2e, what to mock |
| 19 | [Deployment](./19-deployment.md) | Docker, Nginx, CI/CD, scaling |
| 20 | [Folder Structure](./20-folder-structure.md) | The NestJS project layout |
| 21 | [Future Features](./21-future-features.md) | What comes after the core |

## A note on scope

An architecture that describes everything equally describes nothing. Where a
decision is genuinely open, the alternatives are given with the trade-off rather
than a single confident answer — those are the places to argue with before
writing code, not after.
