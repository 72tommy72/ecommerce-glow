# 06 — Jobs, Cache and Search

## RabbitMQ

### Why a broker at all

Three things: work that must not happen inside a request (email, PDF, image
processing), work that must survive a crash (payment reconciliation, payouts),
and fan-out where one fact interests several modules (an order was paid →
notify, reindex, accrue loyalty, decrement stock, update analytics).

Doing fan-out with direct service calls means the order module imports five
other modules and knows about all of them. Publishing one event means it knows
about none.

### Topology

A topic exchange per bounded context, queues per consumer, `x-dead-letter-exchange`
on every queue.

```
exchange: commerce.events   (topic, durable)
  order.placed          → email.order-confirmation
                        → inventory.commit-reservation
                        → analytics.ingest
                        → search.reindex-variants
  order.paid            → email.payment-received
                        → invoice.generate
                        → loyalty.accrue
  order.shipped         → email.shipment
                        → sms.shipment
  order.delivered       → email.review-request (delayed 3 days)
                        → loyalty.confirm
  order.cancelled       → inventory.release
                        → coupon.return-redemption
  payment.failed        → email.payment-failed
  return.refunded       → email.refund
                        → loyalty.reverse
  product.published     → search.index
  product.updated       → search.index
                        → cache.invalidate
  review.created        → product.recompute-rating
                        → moderation.queue
  user.registered       → email.verification
```

### Delivery guarantees

At-least-once, so **every consumer is idempotent**. This is not a
recommendation; a broker will redeliver on network hiccups, on consumer
restarts, and on ack timeouts. A consumer that sends an email twice is a
support ticket; a consumer that decrements stock twice is a lost sale and a
refund.

Idempotency is achieved per consumer by the cheapest available means: a unique
constraint on `(event_id, consumer)` for anything with side effects outside the
database, and naturally idempotent operations (set to a value rather than
increment) everywhere else.

### The outbox

Publishing from inside a service creates a specific bug: the event fires, then
the transaction rolls back, and downstream now believes something that did not
happen. The fix is to write the event into `outbox_messages` **in the same
transaction as the state change**, and have a relay process publish committed
rows and mark them published.

The relay is a small loop with a batch size and a backoff. It is the only place
in the system that talks to the exchange for domain events.

### Retries

Exponential backoff — 1s, 5s, 30s, 5m, 30m — then the dead-letter queue. The
DLQ is monitored and alerts; a message sitting there unnoticed is the same as
data loss with extra steps. Retryable and non-retryable failures are
distinguished: a malformed payload will never succeed and goes straight to the
DLQ rather than burning five attempts.

### Scheduled work

| Job | Cadence | Why |
|---|---|---|
| Release expired reservations | 1 min | Stock held by abandoned checkouts |
| Cancel expired pending orders | 5 min | Cleanup after the above |
| Reconcile payments against the provider | 15 min | Webhooks do get lost |
| Abandoned cart sweep and reminder | hourly | Recovery revenue |
| Rebuild report snapshots | hourly | Dashboards read snapshots, never live tables |
| Search index consistency check | nightly | Projection drift |
| Ledger balance verification | nightly | Sum of transactions vs cached balance |
| Payout computation | weekly | Seller settlement |
| Token and session cleanup | nightly | Table bloat |
| Audit log partition rotation | monthly | |

Reconciliation deserves emphasis. Webhooks are best-effort from the provider's
side too; a scheduled poll comparing local payment state against the provider
catches the ones that never arrived. Without it, a customer paid and the order
sits `pending` forever.

## Redis

### What is cached

| Key | Contents | TTL | Invalidated by |
|---|---|---|---|
| `cat:tree` | Whole category tree | 1 h | Any category write |
| `prod:{id}` | Serialised product detail | 10 m | `product.updated` |
| `prod:list:{hash}` | A page of a listing query | 2 m | Time only |
| `price:{variantId}:{currency}` | Resolved price | 5 m | Price write |
| `stock:{variantId}` | Sellable quantity | 30 s | Every movement |
| `perms:{userId}` | Effective permission set | 15 m | Role change |
| `settings:all` | Runtime configuration | 5 m | Settings write |
| `cart:guest:{token}` | Whole guest cart | 7 d | Write-through |
| `session:{jti}` | Revocation list entry | token TTL | Logout |
| `rate:{scope}:{key}` | Counters | window | — |
| `lock:{resource}` | Distributed lock | 10 s | Release |

### Invalidation

Two strategies, chosen by cost of staleness:

- **Event-driven** for anything a human would notice being wrong — product
  detail, prices, permissions, settings. The consumer of `product.updated`
  deletes the key. Correct immediately, costs a subscription.
- **Short TTL** for anything expensive to invalidate precisely — listing pages,
  facet counts. Two minutes of staleness on a listing is invisible; the
  bookkeeping to invalidate every listing that contains a product is not worth
  it.

Stock is the interesting case: a 30-second TTL on the *displayed* number,
and **no cache at all** on the number checked at checkout. Showing "3 left" when
there are 2 is acceptable; selling the third is not.

### Patterns

**Cache-aside** everywhere. Read, miss, load, set. Write paths delete rather
than update — a write-through cache that computes a slightly different value
than the reader would is a bug that takes a day to find.

**Stampede protection** on hot keys: a short lock so one request rebuilds while
others wait briefly rather than a thousand hitting the database on expiry.

**Never cache** anything user-scoped without the user id in the key, anything
in a checkout path, or anything whose staleness costs money.

**Redis is not a database.** Everything in it can be rebuilt from Postgres.
Guest carts are the closest thing to an exception, and losing one is a bad
minute for a customer, not a data-loss incident.

## Search

### Staged, not chosen up front

**Stage 1 — Postgres.** A `tsvector` column maintained by trigger, GIN indexed,
combined with normal `WHERE` clauses for facets and `COUNT(*) FILTER` for
counts. This handles a few hundred thousand documents with sub-100ms responses
and requires no new infrastructure to operate, back up or monitor.

**Stage 2 — a dedicated engine** (Meilisearch for typo tolerance and speed of
setup, OpenSearch when relevance tuning becomes a job). The trigger is specific,
not vibes: facet counts crossing 100ms, or a genuine need for typo tolerance,
synonyms and per-field weighting.

### The index is a projection

Whatever the stage, the index is rebuilt from Postgres and may be dropped at
any time. Documents are denormalised — product with its variants, brand,
category path, price range, rating and stock flag flattened into one document —
because a search index that requires joins has missed its own point.

Indexing is asynchronous via `product.published` and `product.updated`. The
product detail page reads Postgres directly, so a seller who just saved a change
sees it immediately even while the index catches up.

### Query shape

- **Filtering** — category (using the closure table so a parent matches
  everything beneath it), price range, brand, rating floor, in-stock, attributes.
- **Sorting** — relevance, price both ways, newest, best-selling, rating.
  Best-selling reads a precomputed 30-day window, not a live aggregate.
- **Facets** — counts computed with the current filters applied *except* the
  facet's own dimension, which is what makes "Blue (12)" still visible after
  selecting Blue.
- **Suggestions** — prefix completion over product names, brands and
  categories, with a popularity weight from the events table.
- **Empty results** — never a bare "no results". Relax the narrowest filter and
  offer the count, which turns a dead end into a click.
