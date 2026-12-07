# 03 — Business Rules

Every rule below states **where it is enforced**. A rule enforced only in a
controller is a suggestion: it holds until a job, an import or a second
endpoint does the same thing without asking.

The hierarchy used throughout: a database constraint beats a domain invariant,
which beats a service check, which beats a validation pipe. Push each rule as
far down as it will go.

---

## Catalogue

| Rule | Enforced |
|---|---|
| A product cannot be published without a name, description, image, price and at least one variant | Domain invariant on publish |
| SKU is unique within a seller | `uq_variants_seller_sku` |
| Slug is unique within a parent category | `uq_categories_parent_slug` |
| A category with children or products cannot be deleted | FK restrict + service check for the message |
| A product on any order cannot be deleted, only archived | Service check; FK set-null protects the data regardless |
| Price windows for the same variant and currency cannot overlap | Exclusion constraint |
| Only the owning seller or a catalogue manager may edit a product | Scope guard |

## Availability and cart

| Rule | Enforced |
|---|---|
| An inactive, draft or archived product cannot be added to a cart or ordered | Service check at add and again at checkout |
| Adding to cart reserves nothing | By design — no reservation code on that path |
| Cart quantity cannot exceed sellable quantity | Service check at add and at checkout |
| Cart prices are re-resolved on every read | Cart service always calls pricing |
| A guest cart merges into the customer cart on login, summing quantities | Cart service |
| Carts idle for 30 days are swept | Scheduled job |

Checking availability at add-to-cart **and** at checkout is not redundant. The
first is a courtesy; the second is the one that matters, because minutes pass
in between.

## Checkout and inventory

| Rule | Enforced |
|---|---|
| Checkout recomputes every price, discount, tax and total server-side | Checkout use case; client totals are display only |
| Stock is reserved under a row lock before the payment intent is created | `SELECT … FOR UPDATE` in the reservation repository |
| A reservation expires after 15 minutes | `expires_at` + sweeper job |
| An expired reservation releases stock and cancels the order | Sweeper job |
| `on_hand` and `reserved` can never go negative | `CHECK` constraints |
| `reserved` can never exceed `on_hand` | `CHECK` constraint |
| Every stock change writes a movement row | Repository — the only write path |
| Overselling is never permitted | The two checks above, in the database |

## Coupons and promotions

| Rule | Enforced |
|---|---|
| A coupon applies only when active, in window, under both caps, and its conditions match | Coupon service |
| A customer cannot exceed the per-customer cap | `uq_coupon_user` unique constraint |
| Global redemption cap is not exceeded under concurrency | Conditional update `WHERE redeemed_count < max_redemptions` returning affected rows |
| Redemption is recorded in the order transaction | Same transaction as order creation |
| Discounts never apply to tax | Pricing engine |
| Discounts apply to shipping only for shipping promotions | Pricing engine |
| Cancelling or fully refunding an order returns the redemption | Order event handler |
| Coupons do not stack unless explicitly allowed | Promotion flag, default off |

The global cap is the interesting one. `SELECT count THEN UPDATE` is a race two
concurrent checkouts will win together. A conditional update that reports how
many rows it changed is atomic and needs no lock.

## Orders

| Rule | Enforced |
|---|---|
| Order lines snapshot name, SKU, price, tax rate and image | Order creation; columns are not FKs |
| Stored totals are never recomputed on read | Read path returns stored columns |
| Only declared status transitions are allowed | Central transition table in the domain layer |
| Every transition records actor, reason and time | Transition method is the only write path |
| An order can be cancelled by the customer only while `pending` or `paid` | Domain guard |
| A shipped order cannot be cancelled — it becomes a return | Domain guard |
| Terminal statuses accept no further transition | Transition table |
| A repeated request with the same idempotency key returns the original order | `uq_orders_idempotency` |
| A customer reads only their own orders; a seller only their group; support all | Scope guard |
| Multi-seller orders split into fulfilment groups | Order creation |

## Payments

| Rule | Enforced |
|---|---|
| Provider state wins over local state, always | Webhook handler direction |
| A webhook is processed at most once | `uq_webhook_provider_event` |
| An unverified webhook signature is rejected before parsing | Guard on the raw body |
| Refunds cannot exceed captured minus refunded | `CHECK` + service |
| No card data is stored or logged | Provider-hosted payment page |
| A payment without a matching order is quarantined for a human | Handler writes to a review queue |
| Marking an order paid on the browser redirect is forbidden | Redirect handler only reads state |

That last one is worth stating explicitly because it is the most common
shortcut in e-commerce code. The redirect means the customer's browser came
back. It does not mean money moved.

## Returns and refunds

| Rule | Enforced |
|---|---|
| Only delivered lines can be returned | Service check |
| Returns must be opened within the configured window | Service check against `settings` |
| Returned quantity cannot exceed ordered minus already returned | `CHECK` + service |
| Refund is issued after inspection, not on approval | State machine ordering |
| Refund cannot exceed what was paid for those lines | Computation + payment check constraint |
| Received goods are explicitly routed to sellable or damaged | Inspection step requires the decision |
| A refunded order returns its coupon redemption and reverses loyalty points | Event handlers |

## Reviews

| Rule | Enforced |
|---|---|
| One review per customer per product | `uq_reviews_user_product` |
| `verified_purchase` is derived from delivered orders | Computed at write; not accepted from input |
| Rating is an integer 1–5 | `CHECK` |
| Aggregate rating is recomputed, never incremented | Job on review change |
| A customer may edit or delete only their own review; moderators any | Scope guard |

## Sellers

| Rule | Enforced |
|---|---|
| An unverified seller cannot publish | Service check on publish |
| A seller sees only their own products, orders and payouts | Repository-level `seller_id` filter |
| Commission is resolved at order time and stored on the line | Order creation |
| Payouts cover delivered, non-returned lines only | Payout calculation job |
| A paid payout is immutable | Status guard + no update path |

Enforcing seller scope in the **repository**, not the controller, is
deliberate. Controllers get added; repositories are the chokepoint.

## Users and access

| Rule | Enforced |
|---|---|
| Email is unique, case-insensitively | `citext` + unique index |
| Deleting a user scrubs personal fields and keeps the row | Deletion use case |
| Changing password or email revokes all other sessions | Auth service |
| A role cannot grant a permission the grantor lacks | RBAC service |
| Refund and role-assignment permissions require MFA | Step-up guard |
| Every permission change is audited | Audit interceptor on the RBAC module |

## Money

| Rule | Enforced |
|---|---|
| All amounts are integer minor units | Column type |
| An order's currency is fixed at creation | Column, no update path |
| Order total equals subtotal − discount + shipping + tax | Domain invariant, asserted before persist |
| Ledger balances equal the sum of their transactions | Nightly verification job |
| No total is ever negative | `CHECK` |

The invariant assertion before persist is cheap and catches the class of bug
where a new discount type is added and one of the four terms is forgotten.
