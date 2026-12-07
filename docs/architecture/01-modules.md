# 01 — Modules

Every module below states why it exists, what it owns, and what it is not
allowed to do. The last part matters most: a module that owns no tables is a
service in disguise, and a module that reads another module's tables has
already stopped being a module.

**The rules that apply to all of them**

- A module owns its tables exclusively. No other module writes them, and no
  other module reads them directly.
- Cross-module reads call the owner's service interface.
- Cross-module writes happen through domain events, never through a direct
  call into another module's write path.
- A module exposes: a service interface (for other modules), controllers (for
  HTTP), event publications, and event subscriptions. Everything else is
  internal.
- Circular dependencies between modules are a design error, not a nuisance to
  work around with a forward reference.

---

## Identity & Access

### Auth

**Purpose.** Prove who is calling, and let them stop being that person.

**Owns.** `sessions`, `refresh_tokens`, `password_reset_tokens`,
`email_verification_tokens`, `oauth_accounts`, `mfa_secrets`.

**Use cases.** Register · verify email · log in · refresh · log out · log out
everywhere · request password reset · reset password · link a social account ·
enrol and verify MFA · step-up authentication for sensitive actions.

**Rules.**
- Access tokens are short-lived (15 minutes) and stateless; refresh tokens are
  long-lived (30 days), stored **hashed**, and single-use.
- Refresh rotation with reuse detection: presenting an already-used refresh
  token invalidates the entire family and forces re-authentication. That is the
  signal of a stolen token, and the only cheap way to detect it.
- Password reset and email verification tokens are single-use, expiring, and
  compared in constant time.
- Login, register, reset and resend all answer identically whether or not the
  address exists. Anything else is an account enumeration endpoint.
- Changing a password or email revokes every session except the current one.
- MFA is required for any role holding `payment:refund` or `role:assign`.

**Depends on.** Users (read), Notifications (publish).

**Later.** WebAuthn, device fingerprint on refresh, risk-based step-up.

### Users

**Purpose.** The person, separate from the credential.

**Owns.** `users`, `addresses`, `user_preferences`, `user_consents`.

**Use cases.** Profile read and update · address book CRUD · default shipping
and billing address · communication preferences · consent capture and
withdrawal · account deletion request.

**Rules.**
- Deletion is a soft delete plus a scrub of personal fields. Orders keep a
  reference, because deleting the buyer of a paid order breaks accounting and
  the law in most jurisdictions.
- An address referenced by an order is immutable; editing creates a new row and
  repoints the default. Orders must reproduce the address the parcel was
  actually sent to.
- Consent has a timestamp, a version and a source. "They agreed" is not an
  answer to a regulator without those three.

**Depends on.** Auth (identity), Notifications.

### RBAC

**Purpose.** Decide what an authenticated caller may do, in one place.

**Owns.** `roles`, `permissions`, `role_permissions`, `user_roles`.

**Use cases.** Assign and revoke roles · define a role · resolve the effective
permission set · check a permission · check ownership scope.

**Rules.**
- Permissions are strings shaped `resource:action`. Code checks a permission,
  never a role name.
- Roles are bundles of permissions. A user may hold several; the effective set
  is the union.
- Scope is separate from permission. `product:update` says a seller may update
  products; scoping says *which* products. Both must pass.
- The effective set is cached in Redis and invalidated on assignment change.
- Only `role:assign` may change roles, and no role may grant itself.

**Depends on.** Users. Depended on by everything.

---

## Catalogue

### Products

**Purpose.** What is for sale, and every variation of it.

**Owns.** `products`, `product_variants`, `product_images`,
`product_attributes`, `attribute_values`, `product_categories`.

**Entities.** A **product** is the marketing unit — a name, a description, a
brand, a category. A **variant** is the sellable unit — the SKU, the price, the
barcode, the stock. "Sold out" applies to variants; "discontinued" applies to
products.

Modelling stock on the product instead of the variant is the single most common
catalogue mistake, and it is unfixable later without a migration that touches
orders.

**Use cases.** Create and update a product · manage variants · reorder and set
images · publish and unpublish · assign categories · bulk import · clone.

**Rules.**
- A product must have at least one variant to be publishable.
- A published product needs a name, a description, one image and a price.
- SKU is unique per seller, not globally — two sellers may both use `BLK-01`.
- Price changes are versioned; the current price is a row in `prices` with a
  validity window, which is what makes scheduled and historical pricing possible
  without a second system.
- Deleting a product that appears on any order is refused. Unpublish instead.
- Publishing emits `product.published`, which the search indexer consumes.

**Depends on.** Categories, Brands, Media, Inventory (read), Search (publish).

**Later.** Variant option matrices, product bundles, per-market localisation.

### Categories

**Purpose.** The navigational tree.

**Owns.** `categories`, `category_closure`.

**Rules.** Arbitrary depth, stored as an adjacency list *plus* a closure table
so "everything under Furniture" is one indexed join rather than a recursive
query on every page load. A category with children or products cannot be
deleted. Slugs are unique per parent. Moving a subtree rewrites the closure
rows in one transaction.

### Brands

**Purpose.** Manufacturer identity, and a facet customers actually use.

**Owns.** `brands`. Unique slug, optional logo, optional seller ownership for
private labels.

### Media

**Purpose.** One way to get a file in, one way to get a URL out.

**Owns.** `media_assets`, `media_variants`.

**Rules.**
- Uploads go **direct to S3 with a pre-signed URL**. Routing binaries through
  the API wastes bandwidth and blocks the event loop.
- The row is created first in `pending` and confirmed by the storage event.
  An orphan row is cheap; an orphan object is a leak nobody notices.
- Derivatives (thumbnail, card, hero, WebP/AVIF) are generated by a worker and
  recorded as variants. The client asks for a size, not a file.
- Deletion is soft in the database and deferred in storage, because a CDN keeps
  serving a deleted object for the length of its TTL anyway.

---

## Commerce

### Inventory

**Purpose.** Tell the truth about what can be sold right now.

**Owns.** `stock_items`, `stock_reservations`, `stock_movements`.

**The model.** For a variant in a warehouse: `on_hand` is physical stock,
`reserved` is claimed by pending orders, and **sellable = on_hand − reserved**.
Every change is an append to `stock_movements` with a reason. The current
quantity is derived and cached; the movements are the truth.

**Use cases.** Reserve for checkout · release on cancel or expiry · commit on
payment · receive a shipment · adjust after a stock count · transfer between
warehouses · low-stock alerting.

**Rules.**
- Reservation happens at checkout with a TTL of 15 minutes, under a row-level
  lock (`SELECT … FOR UPDATE`) on the stock row. Optimistic checks lose races,
  and losing a race here means selling something twice.
- An expired reservation is released by a job and the order is cancelled.
- Payment converts reservation to a decrement, recorded as a movement.
- Negative `on_hand` is refused at the database level, not just in code.
- Overselling is never permitted; backorder is a product-level flag that
  changes the promise made to the customer, not a licence to ignore the count.

**Depends on.** Products, Warehouses. Consumed by Orders.

**Later.** Multi-warehouse allocation strategies, safety stock, forecasting.

### Warehouses

**Purpose.** Where stock physically is, so shipping can be quoted honestly.

**Owns.** `warehouses`, `warehouse_zones`.

Even single-location shops benefit: it makes the multi-location migration a
data change rather than a schema change.

### Cart

**Purpose.** Intent to buy, before it becomes a commitment.

**Owns.** `carts`, `cart_items` (Postgres for signed-in customers, Redis for
guests).

**Rules.**
- A cart holds no reservation. Adding to cart claims nothing.
- Prices are re-resolved on every read; a cart shows today's price, not the
  price when the item was added.
- A guest cart merges into the customer cart on login by summing quantities and
  capping at sellable.
- Unavailable lines are flagged, not silently dropped — a cart that quietly
  loses items is worse than one that explains itself.
- Abandoned carts are swept after 30 days, and emit an event the marketing side
  can use.

### Pricing

**Purpose.** Answer "what does this cost for this customer right now", once, so
that the cart, the product page and checkout cannot disagree.

**Owns.** `prices`, `price_lists`, `price_rules`.

**Rules.** A base price per variant per currency. Optional price lists for
segments (B2B, wholesale, staff). Rules apply in a fixed order — base, list
override, rule discount, promotion, coupon — and every applied step is recorded
on the order line so a customer asking "why did I pay this" gets an answer.

### Promotions & Coupons

**Purpose.** Deliberate, bounded discounts.

**Owns.** `promotions`, `coupons`, `coupon_redemptions`.

**Rules.**
- A coupon is redeemable when it is active, within its window, under its global
  cap, under its per-customer cap, and its conditions match the cart.
- Redemption is recorded **inside the order transaction**. Checking then
  inserting without a unique constraint on `(coupon_id, customer_id)` is a race
  that concurrent requests will find.
- Stacking is off by default and enabled per promotion.
- A cancelled or fully refunded order returns the redemption.
- Discounts apply to line subtotals, never to shipping or tax, unless the
  promotion is explicitly a shipping promotion.

### Orders

**Purpose.** The record of what was bought. The centre of the system.

**Owns.** `orders`, `order_items`, `order_fulfilment_groups`,
`order_status_history`, `order_addresses`.

**Rules.**
- An order line **snapshots** the product name, SKU, unit price, tax rate,
  discount and image at the moment of purchase. Nothing about it changes when
  the catalogue changes.
- The status machine is explicit and transitions are validated centrally. See
  [07](07-payments-orders.md).
- Every transition writes to `order_status_history` with actor, reason and
  timestamp. "It says shipped and nobody knows who did that" is not acceptable.
- Multi-seller orders split into fulfilment groups; the customer sees one
  order, each seller sees only their group.
- Totals are stored, not recomputed on read. A recomputed total drifts when tax
  rules change, and last year's invoice must not change.
- Creation is idempotent on a client-supplied key.

**Depends on.** Cart, Inventory, Pricing, Coupons, Payments, Shipping, Tax.

### Payments

**Purpose.** Move money, and record every attempt.

**Owns.** `payments`, `payment_attempts`, `refunds`, `webhook_events`.

**Rules.**
- The provider is authoritative. Local state mirrors it and is corrected by
  webhooks, never the reverse.
- Every webhook is signature-verified, stored by provider event id, and
  processed at most once — the id is a unique constraint, and the duplicate is
  acknowledged with 200 so the provider stops retrying.
- Refunds cannot exceed captured minus already-refunded, enforced by a check
  constraint as well as by code.
- No card data touches the system. Ever. This is not a preference.
- A payment with no matching order is quarantined for a human, not discarded.

### Shipping

**Purpose.** Say what delivery costs and where the parcel is.

**Owns.** `shipping_zones`, `shipping_methods`, `shipping_rates`, `shipments`,
`shipment_tracking_events`.

**Rules.** Rates resolve by destination zone, weight and value. Free-shipping
thresholds are promotions, not hard-coded conditions. A shipment covers a subset
of order lines — partial shipment is normal. Carrier webhooks append tracking
events and move the order to `delivered` on the terminal event.

### Tax

**Purpose.** Compute tax defensibly.

**Owns.** `tax_classes`, `tax_rates`, `tax_zones`.

**Rules.** The rate is resolved from destination, product tax class and
customer type. The **resolved rate is stored on the order line**, because rates
change and an invoice must not. Prices are tax-inclusive or exclusive per
market, decided at configuration and never mixed within one market. B2B
customers with a valid VAT id in another EU state are reverse-charged.

### Returns

**Purpose.** Get goods back and money out, in a way finance can reconcile.

**Owns.** `return_requests`, `return_items`, `return_reasons`.

**Rules.**
- A return is requested against specific order lines, within the return window,
  for delivered lines only.
- The flow is `requested → approved → in_transit → received → inspected →
  refunded`, with `rejected` reachable from `requested` and `inspected`.
- Refund is issued after inspection, not on approval. Approving a return is not
  the same as agreeing the goods are in returnable condition.
- Received goods either go back into sellable stock or into a damaged bucket —
  the inspector decides, and the decision is recorded.
- Refund amount is line total minus any non-refundable shipping, capped at what
  was actually paid for those lines.

---

## Engagement

### Reviews

**Purpose.** Signal from buyers, not from anyone with a keyboard.

**Owns.** `reviews`, `review_votes`, `review_reports`.

**Rules.** One review per customer per product. `verified_purchase` is derived
from delivered orders, never claimed by the reviewer. Reviews are moderated —
either pre-publication or by report, configurable. Aggregate rating is
recomputed by a job on change, not maintained as a counter, because a counter
drifts and never heals.

### Wishlist

**Owns.** `wishlists`, `wishlist_items`. Multiple named lists per customer,
optional sharing by token. Emits events when a wished item drops in price or
returns to stock — one of the highest-converting notifications there is.

### Loyalty

**Owns.** `loyalty_accounts`, `loyalty_transactions`, `loyalty_tiers`.

Points accrue on delivered orders, not paid ones, so a return does not claw
back points already spent. The balance is a **sum of transactions**, never a
mutable counter — the same reasoning as inventory movements.

### Wallet

**Owns.** `wallets`, `wallet_transactions`.

Store credit. Double-entry: every movement has a matching counter-entry, and
the invariant "sum of transactions equals balance" is checked by a nightly job.
A wallet that can silently drift is a liability on the balance sheet.

### Gift cards

**Owns.** `gift_cards`, `gift_card_transactions`. Codes are hashed at rest;
a leaked database should not be spendable. Partial redemption, expiry per
jurisdiction, and balance-as-sum-of-transactions again.

### Notifications

**Purpose.** One place that decides whether to contact someone, and how.

**Owns.** `notification_templates`, `notification_log`,
`notification_preferences`.

**Rules.** Modules publish domain events; they never send mail. This module
subscribes, resolves the customer's channel preferences, renders the template
and dispatches through a provider port. Transactional messages ignore marketing
opt-out; marketing messages never ignore it. Every send is logged with its
provider message id, because "did they get the email" is asked constantly.

### CMS

**Owns.** `pages`, `posts`, `banners`, `navigation_menus`. Content that
marketing changes weekly should not require a deploy. Draft and published
states, scheduled publication, and a rendered-HTML cache.

---

## Operations

### Search

**Purpose.** Fast filtered retrieval with facet counts.

**Owns.** the index and the projection that feeds it — no source-of-truth
tables.

**Rules.** Postgres full-text search is the first implementation and is enough
to a few hundred thousand documents. A dedicated engine (Meilisearch,
OpenSearch) is justified by typo tolerance, faceted counts at scale and
per-field weighting — not by the word "search". The index is a **projection**
rebuilt from Postgres, so it may be dropped and rebuilt at any time. Indexing
is asynchronous and eventually consistent; the product page reads Postgres so
a just-saved change is visible immediately even when the index lags.

### Analytics & Reports

**Owns.** `events` (append-only behavioural log), `report_snapshots`.

Operational reports read pre-aggregated snapshots produced by scheduled jobs.
Running `GROUP BY` over the orders table for a dashboard is how a dashboard
takes down a checkout. Reads for reporting go to a replica.

### Audit log

**Owns.** `audit_logs`.

Append-only, no update or delete grant for the application role. Records actor,
action, resource, before and after, ip, user agent and request id. Written in
the same transaction as the change it describes. Everything touching money,
permissions or customer data is audited without exception.

### Settings

**Owns.** `settings`.

Typed, versioned, cached configuration that operations changes at runtime —
store details, tax mode, return window, thresholds. Distinct from environment
variables, which are deployment concerns and belong in secrets.

### Support

**Owns.** `tickets`, `ticket_messages`, `ticket_attachments`. A ticket links to
an order or a return so an agent sees context without switching systems.

### Seller

**Purpose.** Everything specific to third-party merchants.

**Owns.** `sellers`, `seller_members`, `seller_documents`, `commissions`,
`payouts`, `payout_items`.

**Rules.** A seller is verified before publishing. Commission is per seller,
optionally per category. Payouts are computed from delivered, non-returned
lines minus commission and fees, on a schedule, and are immutable once paid.
Every seller-scoped query is filtered by `seller_id` in the repository layer —
relying on controllers to remember is how one seller sees another's orders.
