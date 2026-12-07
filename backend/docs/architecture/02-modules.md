# 02 · Modules

Every module owns its tables, exposes a narrow interface, and may only reach
other modules through that interface. Direct cross-module table access is the
one rule whose violation quietly turns a modular monolith into a big ball of mud.

Each entry states its dependencies. Read them as a directed graph: if two modules
depend on each other, one of them is wrongly drawn.

---

# Identity & Access

## Auth

**Purpose.** Prove who is calling, and issue credentials that can be revoked.

**Responsibilities.** Registration, email confirmation, login, refresh, logout,
password reset, social sign-in, session listing and revocation.

**Entities.** `Session` (refresh token family, device, IP, last used, revoked
reason), `EmailVerification`, `PasswordReset`, `SocialIdentity`.

**Use cases.** Register · Confirm email · Resend confirmation · Login · Refresh ·
Logout one device · Logout all · Request reset · Complete reset · Link social
identity · List and revoke sessions.

**Business rules.**
- An access token is short-lived (15 min) and carries only identity plus a
  permission version; a refresh token is long-lived, stored hashed, and single
  use.
- Refresh rotation with reuse detection: presenting an already-used refresh token
  revokes the entire family, because that pattern means the token was stolen.
- Password change and reset revoke every session except, optionally, the current
  one.
- Login answers identically for an unknown email and a wrong password. Any
  difference is an account-enumeration oracle.
- Social sign-in links to an existing account only when the provider asserts a
  verified email.

**Dependencies.** Users (read), Notifications (send), Audit.

**Public API.** `register` · `login` · `refresh` · `logout` · `confirmEmail` ·
`resendConfirmation` · `forgotPassword` · `resetPassword` · `sessions`.

**Internal services.** `TokenService` (sign, verify, rotate), `PasswordService`
(hash, verify, strength policy), `SocialProfileMapper`.

**Future.** TOTP two-factor · WebAuthn passkeys · step-up authentication before
sensitive actions · device fingerprint risk scoring.

> **Current — Partial.** One long-lived JWT, stored in a token collection and
> invalidated on logout. No refresh rotation, no reuse detection, no session
> listing. Login already answers uniformly and social sign-in links by email.

## Users

**Purpose.** The person behind the account, and everything that survives a
password change.

**Responsibilities.** Profile, addresses, preferences, account lifecycle.

**Entities.** `User`, `Address`, `UserPreference`.

**Use cases.** View and update profile · Upload avatar · Manage addresses · Set a
default shipping and billing address · Change email (re-verify) · Close account.

**Business rules.**
- Deletion is soft. Orders and invoices must remain readable for tax retention,
  so the profile is anonymised and the order rows keep their foreign key.
- Exactly one default shipping address and one default billing address per user;
  setting a new default clears the previous one in the same transaction.
- An address referenced by an order is immutable — orders snapshot the address
  they shipped to rather than pointing at a row the customer can later edit.

**Dependencies.** Files (avatar), Notifications, Audit.

**Public API.** `getProfile` · `updateProfile` · `changeEmail` · `addresses.*` ·
`closeAccount`.

**Internal services.** `AddressBookService`, `AccountClosureService`.

**Future.** GDPR export · consent ledger · merge duplicate accounts.

> **Current — Partial.** Profile, avatar and soft delete exist. No address book:
> the shipping address is a free-text field typed at checkout, which is why it is
> already effectively snapshotted.

## Roles & Permissions

**Purpose.** Decide what an authenticated caller may do, without scattering role
strings through the code.

**Responsibilities.** Role definitions, permission grants, scope resolution.

**Entities.** `Role`, `Permission`, `RolePermission`, `UserRole`.

**Use cases.** Assign a role · Create a custom role · Grant or revoke a
permission · Resolve the effective permission set for a request.

**Business rules.**
- Permissions are checked, never roles. `orders.refund` is the check;
  `role === 'finance'` is not, because the next role that needs refunds should
  not require a code change.
- Scoped permissions carry a subject: a seller holds `products.update` scoped to
  their own seller id. The guard resolves scope, not the controller.
- System roles cannot be deleted or have their core permissions removed.
- Changing a user's permissions bumps a permission version that invalidates their
  access tokens at next refresh, so a revoked permission does not stay live for
  the remainder of the token's life.

**Dependencies.** None. Everything depends on it.

**Public API.** Internal only — `can(user, permission, subject?)`.

**Internal services.** `PermissionResolver` (with a short Redis cache),
`ScopeEvaluator`.

**Future.** Attribute-based rules (region, order value ceilings) · time-boxed
elevation with expiry · approval workflows for destructive actions.

> **Current — Partial.** A binary `admin` / `user` check in an authorization
> middleware. No permission table and no scoping.

## Audit Log

**Purpose.** Answer "who changed this, when, and from where" without guessing.

**Responsibilities.** Append-only records of privileged and money-touching
actions.

**Entities.** `AuditEvent` (actor, impersonator, action, subject type and id,
before/after diff, ip, user agent, correlation id, timestamp).

**Use cases.** Record an event · Search by subject · Search by actor · Export for
a compliance request.

**Business rules.**
- Append only. No update path exists, and the application role has no `DELETE`
  grant on the table.
- Recording an audit event is part of the same transaction as the change it
  describes. If the audit write fails, the change fails.
- Secrets, tokens and card data are never written into a diff.
- Impersonation is recorded with both identities, so support acting as a customer
  is never indistinguishable from the customer.

**Dependencies.** None.

**Public API.** Admin read endpoints only.

**Internal services.** `AuditRecorder`, `DiffBuilder` (with a field redaction
list).

**Future.** Hash-chained entries for tamper evidence · retention tiering to cold
storage.

> **Current — Not built.**

---

# Catalogue

## Products

**Purpose.** What is for sale, and everything a buyer needs to decide.

**Responsibilities.** Product records, variants, media, publication state,
moderation.

**Entities.** `Product`, `ProductVariant`, `ProductMedia`, `ProductAttribute`.

**Use cases.** Create a draft · Add variants · Attach media · Submit for
moderation · Publish · Unpublish · Archive · Bulk import.

**Business rules.**
- The sellable unit is the **variant**, not the product. Price and stock live on
  the variant; a product with no variants is modelled as one implicit variant so
  the checkout path has a single shape.
- SKU is unique per seller, not globally — two sellers may legitimately use the
  same internal code.
- A product cannot be published without at least one variant with a price and one
  image. Publishing an incomplete product produces support tickets, not sales.
- Archiving never deletes: existing orders reference the variant and must keep
  rendering.
- Price changes never rewrite historical order lines.

**Dependencies.** Categories, Brands, Files, Inventory (read), Search (emit),
Sellers.

**Public API.** `list` · `getBySlug` · `create` · `update` · `publish` ·
`archive` · `variants.*` · `media.*`.

**Internal services.** `SlugService`, `PublicationPolicy`, `VariantMatrixBuilder`.

**Future.** Digital products · configurable bundles · per-region availability ·
scheduled publication.

> **Current — Partial.** A flat product with one default image, sub-images, price,
> discount and stock. No variants, no publication state, no moderation.

## Categories

**Purpose.** The navigational tree buyers browse.

**Responsibilities.** Hierarchy, ordering, category media, category-level SEO.

**Entities.** `Category` (nested set or `parent_id` with a materialised path).

**Use cases.** Create · Move within the tree · Reorder siblings · Merge · List
with product counts.

**Business rules.**
- A category cannot become its own ancestor. The move operation validates the
  path before writing.
- Deleting a category with products is refused; it must be merged or emptied
  first, so products never become unreachable.
- Depth is capped (three levels) — deeper trees are a taxonomy problem that
  filters solve better than nesting.

**Dependencies.** Files, Products (count only, read through an interface).

**Public API.** `tree` · `get` · `create` · `update` · `move` · `delete`.

**Internal services.** `CategoryTreeService`, `PathRecalculator`.

**Future.** Per-locale names · landing pages per category · automatic rules
("everything under 500 in Lighting").

> **Current — Implemented, flat.** Two levels (category and subcategory) with
> product counts, no arbitrary nesting or moves.

## Brands

**Purpose.** Manufacturer identity, used for filtering and trust.

**Responsibilities.** Brand records, logos, brand pages.

**Entities.** `Brand`.

**Use cases.** Create · Update · Merge duplicates · List with counts.

**Business rules.**
- Name unique, case-insensitively. "Sony" and "sony" are one brand.
- Merging rewrites product references in one transaction and records both ids in
  the audit log.

**Dependencies.** Files, Products (count).

**Public API.** `list` · `get` · `create` · `update` · `merge`.

**Future.** Verified brand accounts · brand storefronts.

> **Current — Implemented.**

## Attributes

**Purpose.** Structured product properties that power faceted filtering.

**Responsibilities.** Attribute definitions, allowed values, per-category
assignment.

**Entities.** `Attribute` (code, type, unit, filterable), `AttributeValue`,
`CategoryAttribute`, `ProductAttributeValue`.

**Use cases.** Define an attribute · Assign it to a category · Set values on a
product · Expose it as a facet.

**Business rules.**
- Attributes are typed (enum, number with unit, boolean, text). A numeric
  attribute supports range facets; free text does not become a facet at all.
- Required attributes are enforced at publication, not at draft — otherwise
  nobody can save work in progress.
- Changing an attribute's type is forbidden once values exist; create a new one
  and migrate.

**Dependencies.** Categories, Search.

**Public API.** `list` · `forCategory` · `create` · `update`.

**Future.** Attribute groups · unit conversion · localised value labels.

> **Current — Not built.** Filtering is by category, brand, price and rating only.

---

# Inventory

## Inventory

**Purpose.** Know what can actually be sold, and never promise more than that.

**Responsibilities.** Stock levels per variant per warehouse, reservations,
movements.

**Entities.** `StockItem` (variant, warehouse, on_hand, reserved),
`StockReservation` (cart or order, quantity, expires_at, state),
`StockMovement` (append-only: receipt, sale, return, adjustment, transfer).

**Use cases.** Reserve for checkout · Extend a reservation · Release · Commit on
payment · Receive stock · Adjust after a count · Transfer between warehouses ·
Low-stock alerting.

**Business rules.**
- **Available = on_hand − reserved.** Availability is derived, never stored as a
  third column that can drift.
- Reservation happens at checkout start with a TTL (15 min), not at "add to
  cart"; carts live for weeks and holding stock for them starves real buyers.
- Commit and release are idempotent and keyed by the reservation id, because
  payment webhooks arrive more than once.
- Every level change writes a `StockMovement`. The current level is a projection
  of movements, which makes discrepancies investigable instead of mysterious.
- Concurrent reservation of the same variant is serialised by a per-variant lock
  with a short lease. Optimistic retry on a version column is the fallback.
- Negative on_hand is a database check constraint, not a service-level
  assumption.

**Dependencies.** Warehouses, Products (variants), Orders (events), Notifications.

**Public API.** Internal: `reserve` · `release` · `commit` · `availability`.
Admin: adjustments and movement history.

**Internal services.** `ReservationService`, `AvailabilityProjector`,
`LowStockWatcher`.

**Future.** Backorders with promised dates · safety stock per channel · demand
forecasting · automatic reorder points.

> **Current — Partial.** A single `availableItems` counter decremented at order
> creation and restored on cancellation. No reservation window, so two checkouts
> for the last unit can both succeed; no movement history.

## Warehouses

**Purpose.** Where stock physically is, so shipping can be routed and costed.

**Responsibilities.** Locations, capabilities, cut-off times, transfers.

**Entities.** `Warehouse`, `WarehouseZone`, `StockTransfer`.

**Use cases.** Register a warehouse · Set serviceable regions · Route an order ·
Raise and receive a transfer.

**Business rules.**
- An order is routed to the warehouse that can fulfil the most lines closest to
  the destination; splitting across warehouses is allowed and produces multiple
  shipments under one order.
- A transfer moves stock through an in-transit state — the quantity is neither
  available at the source nor at the destination while it travels.
- Cut-off time determines the promised dispatch date shown at checkout.

**Dependencies.** Inventory, Shipping.

**Public API.** Admin and operations only.

**Internal services.** `FulfilmentRouter`, `TransferService`.

**Future.** Ship-from-store · third-party logistics adapters · zone-level
capacity planning.

> **Current — Not built.** Implicitly one location.

---

# Selling

## Cart

**Purpose.** Hold intent before it becomes an order.

**Responsibilities.** Line items, quantities, guest carts, merge on login,
recalculation.

**Entities.** `Cart`, `CartItem`.

**Use cases.** Add · Update quantity · Remove · Clear · Merge a guest cart into
an account · Recalculate totals · Abandon.

**Business rules.**
- Totals are computed on read, never stored on the cart. Prices, promotions and
  tax all change underneath a cart that sits for a week.
- Adding to cart does **not** reserve stock; it checks availability and warns.
  The reservation belongs to checkout.
- Merging a guest cart sums quantities per variant and clamps each to what is
  available, rather than silently dropping lines.
- A line whose variant was archived or unpublished is kept but marked
  unavailable, so the customer sees what happened instead of a shorter cart.
- Carts expire after 30 days of inactivity and are archived, not deleted, because
  abandonment data is a marketing input.

**Dependencies.** Products, Inventory (read), Pricing, Promotions.

**Public API.** `get` · `addItem` · `updateItem` · `removeItem` · `clear` ·
`merge`.

**Internal services.** `CartPricingService`, `CartMerger`.

**Future.** Saved carts and multiple named carts · shared carts · "buy it again".

> **Current — Partial.** One cart per user, no guest cart and therefore no merge;
> subtotal computed on read, which is already the right call.

## Wishlist

**Purpose.** Deferred intent, and a strong signal for restock and price alerts.

**Responsibilities.** Saved products, notification opt-in.

**Entities.** `WishlistItem`.

**Business rules.**
- A wishlist entry survives a product going out of stock; that is precisely when
  it becomes useful.
- Adding an item that is already saved is a no-op, not an error, and not a
  duplicate row — enforced by a unique constraint.

**Dependencies.** Products, Notifications.

**Public API.** `list` · `add` · `remove`.

**Future.** Multiple named lists · public sharing · gift registry · price-drop
alerts.

> **Current — Implemented** in its basic form.

## Pricing

**Purpose.** Decide what one line costs right now, and prove why later.

**Responsibilities.** Base prices, price lists, currency, price resolution.

**Entities.** `Price` (variant, currency, amount, valid_from, valid_to),
`PriceList` (customer group or region).

**Use cases.** Resolve the effective price · Schedule a change · Apply a customer
group price · Show a compare-at price.

**Business rules.**
- Money is stored in **minor units as an integer**, with the currency alongside.
  Floating point money is a rounding bug waiting for the first invoice.
- Price resolution is deterministic and ordered: customer-group price, then
  scheduled price, then base. The winning rule id is recorded on the order line.
- A discount is never written into the base price; the compare-at value is
  separate, so "was/now" stays truthful and auditable.
- The order line stores the resolved amount. Later price changes never alter
  history.

**Dependencies.** Products, Customers (group).

**Public API.** Internal: `priceFor(variant, context)`.

**Future.** Multi-currency with FX snapshots · B2B tiers · dynamic pricing with
guard rails · cost-based margin floors.

> **Current — Partial.** A single price plus a percentage discount on the product,
> with `finalPrice` computed as a virtual. Stored as a float, which should change.

## Promotions & Coupons

**Purpose.** Deliberate, bounded discounts that cannot be farmed.

**Responsibilities.** Coupon codes, automatic promotions, eligibility, stacking,
budget.

**Entities.** `Promotion` (rule set, benefit, window, budget), `Coupon` (code,
promotion, limits), `CouponRedemption` (append-only).

**Use cases.** Create a promotion · Generate codes in bulk · Validate against a
cart · Apply · Reverse on cancellation · Report on spend.

**Business rules.**
- Validation and redemption are separate. Validation is a read; redemption writes
  a row inside the order transaction. Anything else lets a coupon be spent twice
  by two simultaneous checkouts.
- Per-coupon and per-customer usage limits are enforced by unique constraints on
  the redemption table, not by counting in application code.
- Stacking is opt-in per promotion and resolved by explicit priority. Silent
  stacking is how a 90% discount escapes into production.
- A promotion has a **budget**; once total discount granted crosses it, the
  promotion deactivates itself. This is the circuit breaker for a code that leaks
  to a deals site.
- Cancelling or refunding an order reverses the redemption so the customer gets
  their use back.
- Discounts apply to line subtotals before tax and are apportioned across lines,
  so a partial return refunds a proportional share.

**Dependencies.** Cart, Orders, Customers.

**Public API.** `validate` · `apply` · admin CRUD.

**Internal services.** `RuleEvaluator`, `BenefitCalculator`, `BudgetGuard`.

**Future.** Cart-level rules (buy X get Y) · free-shipping thresholds ·
first-order-only · referral codes · flash sales with countdowns.

> **Current — Partial.** Percentage coupons with an expiry, validated and applied
> at order creation. No usage limits, no per-customer cap, no budget, no
> redemption ledger, and reversal on cancellation is not implemented. Listing
> coupons was public — now admin only.

## Taxes

**Purpose.** Charge the right tax and be able to defend it during an audit.

**Responsibilities.** Rates, rules by jurisdiction and category, inclusive versus
exclusive pricing, exemptions.

**Entities.** `TaxCategory`, `TaxRate` (jurisdiction, category, rate,
valid_from), `TaxExemption`.

**Use cases.** Resolve a rate for a line · Compute order tax · Record on the
order · Produce a tax report.

**Business rules.**
- The rate applied is **written onto the order line**. Rates change; invoices do
  not.
- Whether prices include tax is a store-level setting that must be decided before
  launch, because it changes every displayed number.
- Rounding is per line, half-up, then summed. Summing then rounding produces
  totals that disagree with the line items by a cent, and customers notice.
- Shipping may itself be taxable depending on jurisdiction; that is a rule, not a
  constant.

**Dependencies.** Orders, Settings.

**Public API.** Internal: `taxFor(line, destination)`.

**Future.** External tax engine adapter · VAT/GST registration numbers · reverse
charge for B2B · marketplace facilitator rules.

> **Current — Not built.** No tax is calculated anywhere.

## Shipping

**Purpose.** Decide what delivery costs, how long it takes, and where the parcel
is.

**Responsibilities.** Zones, methods, rate calculation, label creation, tracking.

**Entities.** `ShippingZone`, `ShippingMethod`, `ShippingRate`, `Shipment`,
`ShipmentItem`, `TrackingEvent`.

**Use cases.** Quote rates for a destination · Select a method at checkout ·
Create a shipment · Buy a label · Ingest tracking · Handle a delivery exception.

**Business rules.**
- A quote is bound to the address and cart contents; changing either invalidates
  it, so the price cannot be locked in by editing the cart afterwards.
- One order may produce several shipments (split warehouses, partial stock). The
  order is delivered only when every shipment is.
- Tracking events are ingested idempotently by carrier event id — carriers resend.
- A dimensional weight rule applies where the carrier bills by volume; ignoring it
  loses money on bulky, light goods, which is exactly what furniture is.

**Dependencies.** Warehouses, Orders, Notifications, carrier adapters.

**Public API.** `quote` · `methods` · `track` · admin shipment management.

**Internal services.** `RateEngine`, `LabelService`, `TrackingIngestor`.

**Future.** Carrier rate shopping · pickup points · scheduled delivery windows ·
returns labels bundled with the outbound parcel.

> **Current — Not built.** Shipping is displayed as free and never priced.

## Orders

**Purpose.** The contract between buyer and seller, and the record everything
else reconciles against.

**Responsibilities.** Order creation, line snapshots, status transitions,
cancellation, history.

**Entities.** `Order`, `OrderLine`, `OrderAddress`, `OrderStatusHistory`,
`OrderNote`.

**Use cases.** Place · Cancel · Approve · Route to fulfilment · Advance status ·
Add an internal note · Reorder.

**Business rules.**
- An order **snapshots everything**: product name, variant, unit price, discount
  share, tax rate and amount, and the full address. Nothing is resolved by
  reference at read time, because every one of those can change.
- Order numbers are human-quotable and non-sequential per seller. A globally
  sequential number leaks daily volume to anyone who buys twice.
- Status transitions are a state machine with an explicit allowed set; a
  transition outside it is rejected rather than persisted. Terminal states
  (delivered, refunded, cancelled) accept no further transitions.
- Cancellation is permitted while nothing has shipped. After that it becomes a
  return, which is a different flow with different money movement.
- Every transition writes a history row with actor and reason.
- Placing an order is one transaction: reserve stock, redeem the coupon, write
  the order, create the payment intent record. Any failure rolls the whole thing
  back.

**Dependencies.** Cart, Inventory, Pricing, Promotions, Taxes, Shipping,
Payments, Notifications, Audit.

**Public API.** `place` · `list` · `get` · `cancel` · admin transitions.

**Internal services.** `OrderStateMachine`, `OrderNumberGenerator`,
`OrderTotalsCalculator`.

**Future.** Partial fulfilment per line · order editing before dispatch ·
subscriptions · split payment across methods.

> **Current — Partial.** Orders snapshot name, unit price and quantity, and hold
> the address as text. Statuses exist but transitions are validated loosely, and
> there is no status history, no notes and no order number — the Mongo id is
> shown truncated.

## Payments

**Purpose.** Move money, and know with certainty whether it moved.

**Responsibilities.** Payment intents, webhook ingestion, captures, refunds,
reconciliation.

**Entities.** `Payment` (intent id, method, amount, currency, state),
`PaymentEvent` (raw provider event, append-only), `Refund`.

**Use cases.** Create an intent · Confirm · Handle 3DS · Capture · Refund fully
or partially · Reconcile a daily settlement file · Handle a dispute.

**Business rules.**
- **The webhook is the source of truth, not the browser redirect.** A customer
  closing the tab after paying must still get their order; a customer reaching
  the success page without a webhook must not.
- Every webhook is signature-verified, and processing is idempotent on the
  provider event id. Providers retry, and out of order.
- Amounts are re-derived server side from the order at intent creation. A
  client-supplied amount is a price-tampering hole.
- Refunds never exceed captured minus already refunded, enforced in the database.
- A payment is never in a state the provider does not agree with; the daily
  settlement reconciliation is what catches the ones that drift.
- Card data never touches the platform. The hosted page or Elements handles it,
  which is what keeps PCI scope to SAQ-A.

**Dependencies.** Orders, Wallet, Notifications, Audit.

**Public API.** `createIntent` · `status` · `webhook` · admin refund.

**Internal services.** `StripeGateway`, `WebhookVerifier`, `RefundService`,
`ReconciliationJob`.

**Future.** Multiple gateways behind one port · local wallets and cash on
delivery as first-class methods · installments · saved payment methods · SCA
exemption handling.

> **Current — Partial.** Stripe checkout sessions with a signature-verified
> webhook that sets `isPaid`. No refund flow, no payment event ledger, no
> reconciliation, and cash orders are marked paid implicitly.

## Returns & Refunds

**Purpose.** Take goods back without losing the money trail.

**Responsibilities.** Return requests, approval, inspection, restocking, refund
issuance.

**Entities.** `ReturnRequest`, `ReturnLine`, `Inspection`, `RefundAllocation`.

**Use cases.** Open a request · Auto-approve within policy · Manual review ·
Issue a label · Receive · Inspect · Restock or write off · Refund to the original
method or to wallet.

**Business rules.**
- The return window runs from **delivery**, not from order placement. Using
  placement punishes customers for slow shipping.
- Only delivered, non-digital lines are returnable, and only up to the quantity
  actually delivered.
- Refund amount is the line's paid amount **including its apportioned discount
  share** — refunding the pre-discount price hands back money that was never
  taken.
- Shipping is refunded only on a full return, or when the return is the seller's
  fault.
- Restocking is a decision made at inspection, not on receipt. Damaged goods
  write off to a loss account rather than re-entering sellable stock.
- Refunding reverses the coupon redemption proportionally.

**Dependencies.** Orders, Payments, Inventory, Shipping, Wallet, Notifications.

**Public API.** `request` · `list` · `get` · admin approve, inspect, refund.

**Internal services.** `ReturnPolicyEvaluator`, `RefundAllocator`.

**Future.** Exchanges · instant refunds for trusted customers · return fraud
scoring · consolidated returns.

> **Current — Not built.** An admin can set an order to `refunded`, which restores
> stock; there is no request, inspection or money movement.

---

# Money

## Wallet

**Purpose.** Store credit the platform owes a customer, tracked as a ledger.

**Responsibilities.** Balance, transactions, holds.

**Entities.** `Wallet`, `WalletTransaction` (append-only, signed amount, reason,
reference).

**Business rules.**
- **Balance is the sum of transactions**, never a stored mutable column. This is
  the single most important rule in the module.
- Debits are rejected when they would take the balance below zero, enforced in
  the same transaction that writes them.
- Every entry references its cause: a refund, a goodwill credit, an order
  payment. An entry without a reference cannot be explained to a customer or an
  auditor.
- Credit may carry an expiry, which is itself a scheduled debit entry rather than
  a silent adjustment.

**Dependencies.** Payments, Returns, Orders, Audit.

**Public API.** `balance` · `transactions` · internal `debit` / `credit`.

**Future.** Wallet top-up · transfer between accounts · cash-out to a bank.

> **Current — Not built.**

## Gift Cards

**Purpose.** Prepaid value that can be bought, gifted and redeemed.

**Entities.** `GiftCard` (hashed code, initial value, balance), `GiftCardRedemption`.

**Business rules.**
- The code is stored hashed and shown once. A gift card is a bearer instrument;
  a leaked database of plaintext codes is a leaked pile of cash.
- Redemption is partial and reduces the balance atomically under a lock.
- Buying a gift card is itself an order line, but it does not consume inventory
  and it is not returnable once redeemed.
- Expiry rules are jurisdiction-dependent and configurable, because in several
  places expiring them is illegal.

**Dependencies.** Orders, Payments, Wallet, Notifications.

**Future.** Scheduled delivery to the recipient · corporate bulk issuance.

> **Current — Not built.**

## Loyalty

**Purpose.** Reward repeat purchase in a way that costs less than the margin it
protects.

**Entities.** `LoyaltyAccount`, `PointTransaction`, `Tier`, `RewardRule`.

**Business rules.**
- Points are earned on **delivered, non-returned** value. Awarding at payment
  means paying out for orders that come straight back.
- Earning is pending until the return window closes, then confirmed.
- Redemption converts points to a discount at a fixed, configurable rate and
  writes a ledger entry, exactly like the wallet.
- Tier is recalculated on a rolling window, and demotion is announced before it
  takes effect.

**Dependencies.** Orders, Returns, Promotions, Notifications.

**Future.** Non-purchase earning (reviews, referrals) · partner redemption ·
gamified challenges.

> **Current — Not built.**

---

# Marketplace

## Sellers

**Purpose.** Let third parties sell, while the platform keeps control of the
customer relationship.

**Responsibilities.** Onboarding, KYC, storefront profile, commission terms,
staff.

**Entities.** `Seller`, `SellerStaff`, `SellerDocument`, `CommissionPlan`.

**Business rules.**
- A seller may only read and write their own catalogue, orders and stock. This is
  a scoped permission enforced in the guard, never a `where` clause the developer
  must remember to add.
- Listings from a new seller pass moderation until a trust threshold is reached.
- Suspension unpublishes the catalogue but leaves open orders fulfillable —
  customers must not be punished for the seller's failure.
- Commission is snapshotted onto the order line at purchase, because plans change.

**Dependencies.** Users, Roles, Products, Orders, Payouts, Files.

**Future.** Seller-defined shipping profiles · performance scorecards ·
automated suspension on breach thresholds.

> **Current — Not built.** Single-vendor.

## Payouts

**Purpose.** Pay sellers correctly and on time.

**Entities.** `PayoutAccount`, `PayoutCycle`, `PayoutLine`, `Adjustment`.

**Business rules.**
- Funds are held until the return window closes; paying out earlier makes the
  platform the lender when a refund lands.
- A payout is an immutable statement: gross, commission, refunds, adjustments,
  net. Recomputing an old payout is never allowed.
- Negative balances carry forward rather than generating a debt collection.

**Dependencies.** Orders, Payments, Returns, Sellers.

**Future.** On-demand payouts · multi-currency settlement · invoice generation
for commission.

> **Current — Not built.**

---

# Engagement

## Reviews

**Purpose.** Credible signal from buyers, resistant to manipulation.

**Entities.** `Review`, `ReviewMedia`, `ReviewVote`, `ReviewReport`.

**Business rules.**
- One review per customer per product, enforced by a **unique index**, not by a
  read-then-write check that two concurrent requests both pass.
- Verified-purchase status is derived from delivered orders by the system. A
  client-supplied flag is worthless.
- Aggregate rating is computed from the reviews, not maintained as an incremented
  counter — a counter drifts the first time a delete fails halfway.
- Reviews are moderated after publication, not before, with automatic holds on
  reported content.
- Editing a review resets its helpfulness votes; otherwise a highly-voted review
  can be rewritten into an advertisement.

**Dependencies.** Orders, Products, Users, Notifications, Files.

**Public API.** `list` · `create` · `update` · `delete` · `vote` · `report`.

**Future.** Photo and video reviews · seller replies · review solicitation
campaigns · fake-review detection.

> **Current — Implemented well.** Unique compound index, aggregation-based
> rating, system-derived verification, rating breakdown, admin moderation. No
> votes, media or reports.

## Notifications

**Purpose.** Reach a person on the right channel without spamming them.

**Responsibilities.** Templates, channel routing, preferences, delivery records.

**Entities.** `NotificationTemplate`, `Notification`, `DeliveryAttempt`,
`NotificationPreference`.

**Business rules.**
- Sending is always asynchronous, off a queue. A slow SMTP server must never slow
  down a checkout.
- Transactional messages (order placed, shipped, refunded) ignore marketing
  preferences; marketing messages never ignore them.
- Delivery is recorded with attempts and failures. "We sent it" must be provable.
- Templates are versioned, and the rendered body is stored with the notification
  so a later template edit does not rewrite history.
- A per-user, per-template rate limit prevents a retry loop from mailing someone
  forty times.

**Dependencies.** Every module emits to it; it depends on none of them.

**Public API.** Internal `notify(user, template, payload)`; user-facing
preference management and in-app inbox.

**Future.** Push and web push · WhatsApp · digest batching · send-time
optimisation.

> **Current — Partial.** Emails are sent synchronously and directly from the auth,
> order and contact services. No templates table, preferences, delivery record or
> queue — a mail failure used to fail the request that triggered it.

## Support

**Purpose.** Resolve problems without agents needing database access.

**Entities.** `Ticket`, `TicketMessage`, `Macro`, `ImpersonationSession`.

**Business rules.**
- Agents act **on behalf of** a customer through an explicit impersonation
  session that is time-boxed and fully audited, never by logging in as them.
- Goodwill credit is capped per agent per period; above the cap it needs
  approval.
- A ticket linked to an order shows the order timeline inline, because the first
  question is always "where is it".

**Dependencies.** Orders, Users, Wallet, Audit, Notifications.

**Future.** SLA timers · CSAT · knowledge base suggestions · live chat.

> **Current — Partial.** A contact form that emails the store. No tickets.

## CMS

**Purpose.** Editorial content that markets the catalogue and carries SEO.

**Entities.** `Post`, `Page`, `Banner`, `MenuItem`, `Redirect`.

**Business rules.**
- Draft and published are distinct states; a draft is invisible to the public
  even with a direct link.
- Slugs are unique and stable. Changing one creates a 301 redirect rather than
  breaking every inbound link.
- Scheduled publication is a job, not a filter on read — a scheduled post going
  live should be an event other modules can react to.

**Dependencies.** Files, Users.

**Public API.** `list` · `getBySlug` · admin CRUD.

**Future.** Localisation · A/B tested landing pages · structured data blocks ·
merchandising slots tied to search.

> **Current — Implemented** for posts: draft/published, unique slugs, cover
> images, admin editor. No pages, banners, menus or redirects.
