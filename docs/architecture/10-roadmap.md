# 10 — Roadmap

Ordered by the ratio of value to the disruption of building it. The first group
needs no new infrastructure; the last group changes what the business is.

## Near term — leverage on data already collected

**Recently viewed.** A capped list per user in Redis. An afternoon of work, and
it lifts return-visit conversion more than most features costing weeks.

**Back-in-stock and price-drop alerts.** The wishlist already knows what people
want and inventory already emits movements. Connecting them is a consumer and a
template, and it converts better than any acquisition channel because the
intent is already proven.

**Abandoned cart recovery.** The sweep job exists; adding a staged sequence at
4 hours, 24 hours and 3 days with a small incentive on the last one is
straightforward and measurable.

**Bundles.** "Frequently bought together" as a curated product type with its own
price. Raises average order value without new acquisition.

**Flash sales.** A promotion with a hard window and a stock cap. The engineering
risk is entirely in the thundering herd — pre-warmed cache, a queue in front of
checkout, and stock reserved atomically. The inventory model already handles
the last part, which is why this is feasible rather than terrifying.

## Medium term — new subsystems

**Recommendations.** Start with co-purchase counts computed nightly from order
lines; that alone captures most of the value. Move to collaborative filtering
when the catalogue and the traffic justify it. Do not start with a model — start
with a `GROUP BY`.

**Semantic search.** Embeddings over product text with a vector index, blended
with keyword matching. Worth it when the catalogue is large and customers
describe what they want in words that do not appear in the titles.

**Subscriptions.** Recurring orders with a schedule, pause, skip and a dunning
process for failed renewals. The dunning is the hard part and the reason this
is not near-term: retry ladders, card expiry notices, and grace periods are a
subsystem, not a cron job.

**Multi-currency and multi-region.** Price lists per market, tax rules per
jurisdiction, region-aware inventory. The data model above anticipates this —
prices are already keyed by currency and price list — but the operational
surface is large.

**Warehouse transfers and allocation strategies.** Choosing which warehouse
serves which order by distance, stock and cost. Only meaningful once there is
more than one warehouse, which is exactly why the schema has `warehouse_id`
from day one.

**Inventory forecasting.** Reorder points from velocity and lead time. The
movement log already contains the history required, which is the expensive part
to add retroactively.

## Long term — changes the business shape

**Full marketplace.** The seller module exists in the design; going live means
onboarding flows, KYC, tax reporting per seller, dispute handling and split
payouts through Stripe Connect. Mostly not an engineering problem.

**Affiliate programme.** Attribution links, cookie windows, commission
calculation and payout. The interesting complexity is attribution fairness, not
tracking.

**B2B.** Company accounts with multiple buyers, approval workflows, negotiated
price lists, purchase orders and payment on terms. Effectively a second product
sharing a catalogue.

**Dynamic pricing.** Rules or a model adjusting price by demand, stock age and
competition. Technically easy on top of the pricing module — the price history
and rule engine already exist — and commercially delicate enough that it needs
guardrails, an audit trail and a human override before it is switched on.

**Gift registry.** A shared wishlist with purchase tracking and partial
contribution. Small feature, disproportionate seasonal revenue.

## What is deliberately not on this list

**Microservices.** Not a feature. If a module needs independent scaling, extract
that one module and keep the rest as it is.

**GraphQL alongside REST.** Two API surfaces to secure, document, rate limit and
version. Sparse fieldsets solve the over-fetching problem that usually motivates
it.

**A custom admin framework.** Every hour spent on a bespoke table component is
an hour not spent on the commerce logic that is actually specific to this
business.
