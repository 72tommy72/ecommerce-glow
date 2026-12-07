# 09 — Deployment and Project Structure

## Production topology

```
                        Route 53 / DNS
                              │
                    ┌─────────▼─────────┐
                    │   CDN (CloudFront)│  static, images, cached GETs
                    └─────────┬─────────┘
                              │
                    ┌─────────▼─────────┐
                    │  Load balancer    │  TLS termination, health checks
                    └─────────┬─────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
        ┌──────────┐    ┌──────────┐    ┌──────────┐
        │  Nginx   │    │  Nginx   │    │  Nginx   │
        │  + API   │    │  + API   │    │  + API   │   stateless, N replicas
        └────┬─────┘    └────┬─────┘    └────┬─────┘
             └───────────────┼───────────────┘
                             │
        ┌────────────────────┼────────────────────┐
        ▼                    ▼                    ▼
  ┌───────────┐       ┌───────────┐        ┌────────────┐
  │ PostgreSQL│       │   Redis   │        │  RabbitMQ  │
  │  primary  │       │  cluster  │        │  cluster   │
  │     │     │       └───────────┘        └─────┬──────┘
  │     ▼     │                                  │
  │  replica  │◀── reports, analytics       ┌────▼─────┐
  └───────────┘                             │ Workers  │ N replicas
                                            └──────────┘
```

The API is stateless — no session in memory, no file on local disk, no
in-process cache that matters. That is what makes horizontal scaling a replica
count rather than a project.

Workers run the same image with a different command. Sharing the image means a
worker cannot drift from the API in what the domain layer believes.

## Docker

**Multi-stage build.** Stage one installs all dependencies and compiles. Stage
two starts from `node:20-alpine`, copies `dist` and production dependencies
only, runs as a non-root user, and declares a healthcheck. A production image
carrying `devDependencies` is both larger and a bigger attack surface for no
benefit.

**Layer order matters.** `package*.json` copied and installed before source, so
a code change does not re-resolve the dependency tree.

**Signals.** `dumb-init` as PID 1 so `SIGTERM` reaches Node, and the app closes
the HTTP server, drains in-flight requests, and closes the pool and the AMQP
channel before exiting. A container killed mid-request loses that request; a
container that drains does not.

**Compose for development** brings up API, worker, Postgres, Redis, RabbitMQ,
MailHog and MinIO, with source mounted and hot reload. The point is that a new
developer runs one command and has a working system, including S3 and email,
without an AWS account.

## Nginx

TLS termination with a modern cipher suite. Brotli and gzip. Static assets with
a one-year cache and hashed filenames. A coarse IP rate limit as the first
layer. Request body cap. `X-Request-Id` generated when absent and passed
through. Proxy timeouts set deliberately — a 60-second default hides a hung
upstream behind a browser that gave up long ago.

Webhook paths are exempt from body transformation, because signature
verification needs the bytes exactly as sent.

## CI/CD

```
push
 ├─ lint + typecheck
 ├─ unit tests
 ├─ integration tests   (Postgres + Redis services)
 ├─ dependency audit
 └─ build image

merge to main
 ├─ e2e against an ephemeral stack
 ├─ push image tagged with the commit sha
 ├─ deploy to staging
 ├─ smoke tests
 └─ manual approval → production

production deploy
 ├─ run migrations           (separate job, expand-only)
 ├─ rolling replica update
 ├─ health gate
 └─ automatic rollback on failed health or an error-rate spike
```

**Migrations run before the deploy and must be backwards compatible** with the
running version — expand, deploy, contract in a later release. Renaming a column
in one step means the old replicas break the moment the migration lands, which
is a self-inflicted outage during every rolling update.

**Secrets** come from the platform's secret store injected as environment at
runtime. Never in the image, never in the repository, never in CI logs. CI
holds only a deploy credential, scoped to deploying.

**Rollback** is redeploying the previous image tag. Which is only true if
migrations were expand-only — otherwise there is no rollback, just a forward
fix under pressure.

## Environments

| | Data | Payments | Purpose |
|---|---|---|---|
| local | seeded fixtures | Stripe test | Development |
| ci | ephemeral | mocked | Automated tests |
| staging | anonymised copy | Stripe test | Verification, load |
| production | real | live | — |

Staging uses an anonymised copy, not a synthetic dataset. The bugs that reach
production are the ones that need production-shaped data.

## Scaling order

Bottlenecks show up in a predictable sequence, and the cheap fix usually comes
first:

1. **Database connections** → PgBouncer.
2. **Read load** → replicas for reports, then for catalogue reads.
3. **Repeated reads** → Redis, on the keys that profiling names.
4. **Slow requests** → move work to workers; scale worker replicas
   independently, since a mail backlog should not require more API capacity.
5. **Search** → dedicated engine.
6. **Write throughput** → partition the append-only tables (events, audit,
   movements) by month before sharding anything.
7. **Genuine module hotspot** → extract that module. Only here, and only with
   evidence.

Reaching for step 7 first is the mistake this whole architecture is arranged to
avoid.

## Project structure

```
src/
├── main.ts                        HTTP entrypoint
├── worker.ts                      consumer entrypoint, same domain layer
├── app.module.ts
│
├── config/                        typed, validated at boot — fail fast
│   ├── configuration.ts
│   ├── validation.schema.ts
│   └── namespaces/                database, redis, rabbitmq, stripe, s3, mail
│
├── shared/
│   ├── domain/                    Entity, AggregateRoot, ValueObject, DomainEvent,
│   │                              Money, Result
│   ├── application/               UseCase, TransactionManager, ports
│   ├── errors/                    DomainError, ApplicationError, the code registry
│   ├── decorators/                @CurrentUser, @RequirePermission, @Idempotent, @Audit
│   ├── guards/                    JwtAuthGuard, PermissionsGuard, ScopeGuard, ThrottleGuard
│   ├── interceptors/              Serialize, Audit, Metrics, RequestContext
│   ├── pipes/                     ZodValidationPipe
│   ├── filters/                   AllExceptionsFilter → the error envelope
│   └── utils/
│
├── infrastructure/                everything that talks to the outside
│   ├── database/
│   │   ├── prisma.service.ts
│   │   ├── transaction.manager.ts
│   │   └── repositories/          concrete implementations of domain ports
│   ├── cache/                     redis.service, cache.service, lock.service
│   ├── messaging/                 publisher, consumers, outbox.relay
│   ├── storage/                   s3.adapter (implements StoragePort)
│   ├── payment/                   stripe.adapter (implements PaymentPort)
│   ├── mail/                      ses.adapter, local.adapter
│   ├── search/                    postgres.adapter, meilisearch.adapter
│   └── observability/             logger, metrics, tracing
│
├── modules/
│   ├── auth/
│   │   ├── domain/                entities, value objects, events, ports
│   │   ├── application/           use-cases/, dto/, mappers/
│   │   ├── infrastructure/        prisma repositories, strategies
│   │   ├── interface/             controllers, presenters
│   │   └── auth.module.ts
│   ├── users/                     same five folders
│   ├── rbac/
│   ├── catalogue/                 products, variants, categories, brands, media
│   ├── pricing/
│   ├── inventory/
│   ├── warehouses/
│   ├── cart/
│   ├── checkout/                  the orchestrator — depends on many, owns nothing
│   ├── orders/
│   ├── payments/
│   ├── shipping/
│   ├── tax/
│   ├── promotions/                promotions and coupons
│   ├── returns/
│   ├── reviews/
│   ├── wishlist/
│   ├── loyalty/
│   ├── wallet/
│   ├── gift-cards/
│   ├── notifications/
│   ├── search/
│   ├── analytics/
│   ├── reports/
│   ├── content/                   CMS
│   ├── support/
│   ├── sellers/
│   ├── settings/
│   └── audit/
│
prisma/
├── schema.prisma
├── migrations/
└── seed.ts
test/
├── unit/  integration/  e2e/  fixtures/  factories/
docker/
├── Dockerfile  Dockerfile.dev  docker-compose.yml  nginx/
.github/workflows/
└── ci.yml  deploy-staging.yml  deploy-production.yml
```

**Why every module repeats the same five folders.** Consistency is worth more
than brevity here: a developer opening `returns/` for the first time already
knows where the business rules are. `domain` has no imports from Nest, Prisma or
Express — it is plain TypeScript, which is what makes it testable without
infrastructure and portable if the framework changes.

`checkout` is deliberately a module that owns no tables. It orchestrates cart,
pricing, inventory, promotions, orders and payments inside one transaction.
Putting that logic in `orders` would make the orders module depend on six
others, and every dependency arrow would point the wrong way.
