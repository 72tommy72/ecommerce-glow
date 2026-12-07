# 02 — Data Model

PostgreSQL, accessed through Prisma. Conventions first, because they remove
most of the per-table commentary.

## Conventions

**Keys.** UUID v7 primary keys, named `id`. v7 is time-ordered, so it indexes
like a sequence while staying unguessable in a URL — v4 fragments B-tree
inserts, and bigint sequences leak volume to anyone who can read an id.

**Money.** Two columns, always: `*_cents BIGINT` and `currency CHAR(3)`. No
decimals, no floats. A total is stored, not derived, on anything a customer or
an accountant will look at again.

**Time.** `TIMESTAMPTZ` everywhere. The database runs in UTC and conversion is
a presentation concern.

**Audit columns.** Every table carries `created_at`, `updated_at`. Tables that
are edited by staff also carry `created_by`, `updated_by`. Tables where history
matters carry `deleted_at` and are queried through a scope that excludes it.

**Soft delete only where justified** — users, orders, products, media, sellers.
Join tables, tokens and movements are deleted outright. A `deleted_at` on every
table is a filter you will forget on exactly one query, and that query will be
the one on the invoice.

**Naming.** `snake_case` tables in the plural, singular column names, foreign
keys as `<entity>_id`, indexes as `idx_<table>_<columns>`, uniques as
`uq_<table>_<columns>`.

**Enums** live in Postgres as native enums when the set is stable (order
status, payment status) and as lookup tables when operations must extend them
(return reasons, notification templates).

---

## Identity

### `users`

The person. Credentials live here; sessions do not.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK |
| `email` | citext | `uq_users_email`, case-insensitive by type not by lower() |
| `email_verified_at` | timestamptz | null until verified |
| `password_hash` | text | nullable — social-only accounts have none |
| `first_name`, `last_name` | text | |
| `phone` | text | E.164 |
| `status` | enum | `active`, `suspended`, `deleted` |
| `locale`, `currency` | text | display preferences |
| `last_login_at` | timestamptz | |
| `deleted_at` | timestamptz | soft delete |

Indexes: `uq_users_email`, `idx_users_status`, partial index on
`deleted_at IS NULL` for the hot path.

Deletion scrubs `first_name`, `last_name`, `phone` and rewrites `email` to a
tombstone, keeping the row so `orders.user_id` stays valid.

### `sessions` / `refresh_tokens`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | uuid | FK → users, **cascade delete** |
| `token_hash` | text | SHA-256, never the token |
| `family_id` | uuid | rotation family, for reuse detection |
| `used_at` | timestamptz | non-null means consumed |
| `expires_at` | timestamptz | |
| `ip`, `user_agent` | text | shown in "your devices" |
| `revoked_at` | timestamptz | |

Index on `token_hash`, on `(user_id, revoked_at)`, and on `expires_at` for the
cleanup job. Presenting a token whose `used_at` is set revokes the whole
`family_id`.

### `addresses`

FK to users with cascade. `is_default_shipping`, `is_default_billing` enforced
one-per-user by a partial unique index — `UNIQUE (user_id) WHERE
is_default_shipping`. Doing it in application code means two tabs can both set
a default.

### `roles`, `permissions`, `role_permissions`, `user_roles`

Join tables cascade on both sides. `permissions.key` unique, shaped
`resource:action`. `user_roles` carries `(user_id, role_id, seller_id NULL)` so
the same role can be held globally or scoped to one seller, and its unique
constraint spans all three.

---

## Catalogue

### `products`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK |
| `seller_id` | uuid | FK → sellers, **restrict** |
| `brand_id` | uuid | FK → brands, **set null** |
| `name`, `slug` | text | `uq_products_seller_slug` |
| `description` | text | |
| `status` | enum | `draft`, `active`, `archived` |
| `tax_class_id` | uuid | FK, restrict |
| `published_at` | timestamptz | |
| `deleted_at` | timestamptz | |

Restrict on seller because deleting a seller with live products should fail
loudly rather than cascade away a catalogue. Set null on brand because a brand
can retire without taking products with it.

Indexes: `idx_products_status_published`, `idx_products_seller`,
`idx_products_brand`, GIN on `to_tsvector(name || description)`.

### `product_variants`

The sellable unit. `product_id` FK cascade — a variant without its product is
meaningless. `sku` unique per seller, `barcode` unique globally where present,
`weight_grams`, `dimensions`, `position`, `deleted_at`.

`uq_variants_seller_sku` spans `(seller_id, sku)`, denormalising `seller_id`
onto the variant so the constraint is enforceable in one index.

### `prices`

`(variant_id, currency, price_list_id, valid_from, valid_to)` with
`amount_cents`, `compare_at_cents`. An exclusion constraint prevents
overlapping windows for the same key — Postgres can enforce "no two prices
active at once", so it should.

### `categories` + `category_closure`

`categories` holds `parent_id` (FK self, restrict), `name`, `slug`,
`position`. `uq_categories_parent_slug` on `(parent_id, slug)`.

`category_closure` holds `(ancestor_id, descendant_id, depth)`, PK on the pair,
cascade from both. This is what makes "all products under Furniture" a single
join. Rewritten transactionally when a subtree moves.

### `media_assets`

`storage_key` unique, `mime_type`, `bytes`, `width`, `height`, `checksum`,
`status` (`pending`, `ready`, `failed`), `deleted_at`. `media_variants` holds
derivative sizes with FK cascade.

---

## Commerce

### `stock_items`

| Column | Type | Notes |
|---|---|---|
| `variant_id` | uuid | FK cascade |
| `warehouse_id` | uuid | FK restrict |
| `on_hand` | integer | `CHECK (on_hand >= 0)` |
| `reserved` | integer | `CHECK (reserved >= 0)` |
| `reorder_point` | integer | drives low-stock alerts |
| `version` | integer | optimistic lock for non-critical updates |

PK is the composite `(variant_id, warehouse_id)`. A second check enforces
`reserved <= on_hand`. The database refusing to go negative is the backstop for
every concurrency bug the code does not catch.

### `stock_reservations`

`order_id`, `variant_id`, `warehouse_id`, `quantity`, `expires_at`, `status`
(`active`, `committed`, `released`). Index on `expires_at WHERE status =
'active'` — the sweeper's only query.

### `stock_movements`

Append-only: `variant_id`, `warehouse_id`, `delta`, `reason` (`sale`,
`return`, `adjustment`, `receipt`, `transfer`, `damage`), `reference_type`,
`reference_id`, `actor_id`, `created_at`. No update, no delete. The sum of
deltas must equal `on_hand`, verified nightly.

### `carts` / `cart_items`

`carts` has `user_id` (nullable, for guests), `guest_token`, `currency`,
`expires_at`. `cart_items` has `(cart_id, variant_id)` unique, `quantity`
with `CHECK (quantity > 0)`, cascade from cart.

### `orders`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK |
| `number` | text | human-facing, `uq_orders_number`, generated not sequential-guessable |
| `user_id` | uuid | FK **restrict** — never orphan an order |
| `status` | enum | see [07](07-payments-orders.md) |
| `currency` | char(3) | |
| `subtotal_cents` | bigint | sum of line totals before tax and shipping |
| `discount_cents` | bigint | |
| `shipping_cents` | bigint | |
| `tax_cents` | bigint | |
| `total_cents` | bigint | `CHECK (total_cents >= 0)` |
| `idempotency_key` | text | `uq_orders_idempotency` |
| `placed_at`, `paid_at`, `cancelled_at` | timestamptz | |

Indexes: `idx_orders_user_created`, `idx_orders_status`,
`idx_orders_placed_at`.

### `order_items`

The snapshot. `order_id` cascade, `variant_id` **set null** — a variant may
eventually be deleted, and the order line must survive it, which is exactly why
the line carries its own copy of `product_name`, `variant_name`, `sku`,
`image_url`, `unit_price_cents`, `quantity`, `discount_cents`,
`tax_rate`, `tax_cents`, `total_cents`, plus `seller_id` and
`fulfilment_group_id`.

### `order_status_history`

`order_id` cascade, `from_status`, `to_status`, `actor_id` (null for system),
`reason`, `metadata jsonb`, `created_at`. Append-only.

### `order_addresses`

A **copy** of the shipping and billing address at purchase time, not a FK to
`addresses`. Customers edit their address book; parcels were sent somewhere
specific.

### `payments` / `refunds` / `webhook_events`

`payments`: `order_id`, `provider`, `provider_payment_id` unique, `status`,
`amount_cents`, `captured_cents`, `refunded_cents`, `method_brand`,
`method_last4`, `failure_code`. Check: `refunded_cents <= captured_cents`.

`refunds`: `payment_id` cascade, `amount_cents`, `reason`, `status`,
`provider_refund_id` unique, `return_request_id` nullable.

`webhook_events`: `provider`, `provider_event_id` **unique**, `type`,
`payload jsonb`, `processed_at`, `error`. The unique constraint is the entire
idempotency mechanism; everything else is bookkeeping.

### `coupons` / `coupon_redemptions`

`coupons`: `code` unique (stored uppercase), `type` (`percent`, `fixed`,
`free_shipping`), `value`, `min_subtotal_cents`, `starts_at`, `ends_at`,
`max_redemptions`, `max_per_user`, `redeemed_count`.

`coupon_redemptions`: `(coupon_id, user_id, order_id)` with
`uq_coupon_user` on `(coupon_id, user_id)` when the per-user cap is one. The
constraint is what makes concurrent redemption safe; the counter is for display.

### `return_requests` / `return_items`

`return_requests`: `order_id` restrict, `user_id`, `status`, `reason_code`,
`comment`, `approved_by`, `received_at`, `inspected_at`, `refund_id`.

`return_items`: `return_request_id` cascade, `order_item_id` restrict,
`quantity` with a check that it does not exceed the ordered quantity minus
already-returned.

### `shipments` / `shipment_items` / `shipment_tracking_events`

Shipment carries `order_id`, `carrier`, `tracking_number`, `status`,
`shipped_at`, `delivered_at`. Tracking events append-only with
`provider_event_id` unique for the same idempotency reason as payments.

---

## Ledgers

`loyalty_transactions`, `wallet_transactions`, `gift_card_transactions` share a
shape: an owner reference, a signed `amount`, a `reason`, a reference to what
caused it, and no update path. Balance is `SUM(amount)`, cached and verified
nightly. Mutable balance columns drift, and drift in a money column is
discovered by a customer, not by a test.

---

## Platform

### `audit_logs`

`actor_id` (null for system), `actor_type`, `action`, `resource_type`,
`resource_id`, `before jsonb`, `after jsonb`, `ip`, `user_agent`,
`request_id`, `created_at`. Partitioned monthly. The application role holds
INSERT and SELECT only — no UPDATE, no DELETE.

### `outbox_messages`

`aggregate_type`, `aggregate_id`, `event_type`, `payload jsonb`,
`created_at`, `published_at`, `attempts`, `last_error`. Index on
`published_at IS NULL`. Written in the business transaction, drained by the
relay.

### `events`

Behavioural analytics: `user_id`, `session_id`, `type`, `properties jsonb`,
`occurred_at`. Partitioned monthly, retention-capped, never joined to in a
request path.

---

## Relationships

**One to one**
- user ↔ wallet, user ↔ loyalty account, order ↔ payment (in the common case),
  return request ↔ refund.

**One to many**
- user → addresses, sessions, orders, reviews, tickets
- seller → products, fulfilment groups, payouts
- product → variants, images
- variant → prices, stock items
- order → items, shipments, status history, returns
- category → children (self-referencing)
- payment → refunds

**Many to many**
- products ↔ categories, via `product_categories`
- users ↔ roles, via `user_roles`
- roles ↔ permissions, via `role_permissions`
- categories ↔ categories, via `category_closure` (ancestry)
- orders ↔ coupons, via `coupon_redemptions`

Every join table has a composite unique on its pair, cascades from both sides,
and carries `created_at`. A join table without the unique constraint is a
duplicate-row incident waiting for concurrency.

## Cascade summary

| Parent | Child | On delete | Why |
|---|---|---|---|
| user | sessions, cart, wishlist | cascade | Worthless without the owner |
| user | orders | restrict | An order must keep its buyer |
| product | variants, images | cascade | Parts of the product |
| variant | order_items | set null | The line snapshot outlives the catalogue |
| order | items, history, shipments | cascade | Parts of the order |
| order | payments | restrict | Money records outlive convenience |
| seller | products | restrict | Fail loudly rather than erase a catalogue |
| category | children | restrict | Force an explicit move |
| brand | products | set null | Brands retire, products remain |
