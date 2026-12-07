# 07 — Payments, Orders, Notifications

## The Stripe flow

### Why hosted, not embedded

Card data never reaches the application. Not the server, not the logs, not a
crash dump. Stripe Checkout or Payment Elements collects it in an iframe served
from Stripe's origin, which drops PCI scope from SAQ D to SAQ A — the
difference between an annual audit and a questionnaire.

### Happy path

```
1. POST /checkout  (Idempotency-Key)
     ├─ recompute prices, discounts, shipping, tax
     ├─ reserve stock                    (row lock, 15-minute TTL)
     ├─ create order                     status = pending
     ├─ create payment row               status = requires_payment
     └─ create Stripe PaymentIntent      amount from the order, not the client
                                         metadata: { orderId, idempotencyKey }
2. Client confirms payment on Stripe's surface
3. Stripe → POST /webhooks/stripe        payment_intent.succeeded
     ├─ verify signature against the RAW body
     ├─ insert webhook_events            unique on provider_event_id
     ├─ load order by metadata.orderId
     ├─ mark payment captured
     ├─ commit reservation → stock movement
     ├─ transition order pending → paid
     ├─ record coupon redemption as final
     └─ outbox: order.paid
4. Browser returns to /order/{id}        reads state, never sets it
```

Step 4 is the one that gets shortcut. The redirect proves the customer's
browser came back — not that money moved. A customer who closes the tab after
paying must still get their order; a customer who edits the return URL must not.

### Signature verification

The raw body, byte for byte, before any JSON middleware touches it. Express and
Nest both parse bodies by default, and a re-serialised body produces a
different signature. The route is registered with a raw-body parser
specifically, and this is the single most common cause of "webhook signature
verification failed".

### Idempotency

`provider_event_id` has a unique constraint. A duplicate insert means the event
was already handled: acknowledge with 200 and stop. Returning an error makes
Stripe retry a message that already succeeded, forever.

Order of operations matters — record the event, then act. Acting first and
recording after leaves a window where a crash replays side effects.

### Failure and retry

| Outcome | Handling |
|---|---|
| `payment_intent.payment_failed` | Order stays `pending`, reservation still held. Failure code stored. Customer may retry against the same order. |
| Card declined for funds | Same. The reservation expiry is the deadline, and the customer is told when it is. |
| 3-D Secure required | `requires_action`; the client completes the challenge. Not a failure. |
| Reservation expires while unpaid | Job releases stock, cancels the order, cancels the PaymentIntent, emails the customer. |
| Webhook never arrives | The reconciliation job polls Stripe every 15 minutes for pending payments and applies whatever it finds. |
| Payment succeeded, order missing | Quarantined for a human. Never auto-refunded — that is how a real order gets refunded because of a bug in a lookup. |
| Amount mismatch | Refuse to mark paid, alert. Means the intent was created with the wrong amount. |

Reconciliation is not optional. Webhooks are best-effort; a network partition on
the provider's side means a customer paid and the order sits pending forever
unless something goes looking.

### Refunds

Initiated from a return's inspection step or by staff. Amount is validated
against `captured − refunded` in code *and* by a check constraint. The Stripe
refund is created with an idempotency key derived from the refund row's id, so a
retried request never double-refunds. The `charge.refunded` webhook confirms and
finalises local state — the same direction of truth as capture.

Partial refunds are the norm: one line of a five-line order came back damaged.
Refunding at order granularity is a design that fails on contact with reality.

## Order lifecycle

```
                      ┌──────────┐
                      │ pending  │  created, stock reserved, awaiting payment
                      └────┬─────┘
                  paid     │     expiry / customer cancel / payment failed
            ┌──────────────┴────────────────┐
            ▼                               ▼
      ┌──────────┐                   ┌─────────────┐
      │   paid   │                   │  cancelled  │ (terminal)
      └────┬─────┘                   └─────────────┘
           │ seller accepts                 ▲
           ▼                                │ staff cancel (pre-shipment)
    ┌──────────────┐                        │
    │  processing  │────────────────────────┘
    └────┬─────────┘
         │ picked and packed
         ▼
    ┌──────────┐
    │  packed  │
    └────┬─────┘
         │ handed to carrier
         ▼
    ┌──────────┐        carrier webhook
    │ shipped  │──────────────┐
    └──────────┘              ▼
                        ┌───────────┐
                        │ delivered │
                        └─────┬─────┘
                              │ return requested and completed
                              ▼
                    ┌────────────────┐      ┌──────────┐
                    │    returned    │─────▶│ refunded │ (terminal)
                    └────────────────┘      └──────────┘
```

### Transition table

| From | To | Who | Guard |
|---|---|---|---|
| pending | paid | system | Payment captured for the full amount |
| pending | cancelled | customer, staff, system | Always |
| paid | processing | seller, staff | — |
| paid | cancelled | staff | Triggers a full refund |
| processing | packed | seller | Every line allocated |
| processing | cancelled | staff | Triggers a full refund |
| packed | shipped | seller | Tracking number present |
| shipped | delivered | system, staff | Carrier event or manual |
| delivered | returned | system | A return request reached `received` |
| returned | refunded | system | Refund captured |
| any | refunded | finance | Explicit, audited, reason required |

Two properties are enforced centrally rather than at call sites: **a shipped
order cannot be cancelled** (it becomes a return, which is a different process
with different money), and **terminal statuses accept nothing further**. Both
live in one transition table that every path must go through.

### Partial states

An order with three sellers has three fulfilment groups, each with its own
status. The order-level status is derived as the *least advanced* group — an
order is "shipped" only when everything has shipped. Showing "shipped" while a
box is still on a shelf generates the support ticket you were trying to avoid.

## Notifications

### Principle

Modules publish events. Modules never send messages. One module subscribes,
decides the channel, renders and dispatches. Without that, `send email` calls
sprout in twelve services and nobody can answer "what do we send after
delivery" without grepping.

### Channels

| Channel | Used for | Constraint |
|---|---|---|
| **Email** | Everything transactional; the durable record | Must render without images and without CSS |
| **SMS** | Time-critical only — OTP, out for delivery | Costs money per message; never marketing without explicit opt-in |
| **Push** | Order updates for app users | Requires a device token; silently fails, so never the only channel |
| **In-app** | A readable history of everything sent | The fallback when every other channel is off |

### Catalogue

| Event | Email | SMS | Push | In-app |
|---|---|---|---|---|
| Registration | verify | — | — | — |
| Password reset | ✓ | — | — | — |
| New device login | ✓ | — | — | ✓ |
| Order placed | ✓ | — | ✓ | ✓ |
| Payment received | ✓ | — | — | ✓ |
| Payment failed | ✓ | — | ✓ | ✓ |
| Shipped | ✓ | ✓ | ✓ | ✓ |
| Out for delivery | — | ✓ | ✓ | ✓ |
| Delivered | ✓ | — | ✓ | ✓ |
| Review request (+3 days) | ✓ | — | — | ✓ |
| Return approved / refunded | ✓ | — | ✓ | ✓ |
| Back in stock (wishlist) | ✓ | — | ✓ | ✓ |
| Price drop (wishlist) | ✓ | — | ✓ | ✓ |
| Abandoned cart (+4 h) | ✓ | — | — | — |
| Seller: new order | ✓ | — | ✓ | ✓ |
| Seller: low stock | ✓ | — | — | ✓ |
| Seller: payout sent | ✓ | — | — | ✓ |

### Rules

- **Transactional ignores marketing opt-out.** A receipt is not marketing, and
  suppressing it because someone unsubscribed from a newsletter is a support
  problem and in some places a legal one.
- **Marketing never ignores opt-out.** No exceptions, no "but this one is
  useful".
- **Every send is logged** with template, channel, provider message id and
  status. "Did they get it" is asked constantly, and the honest answer needs a
  record.
- **Rate limited per user per template** so a bug in a loop cannot send four
  hundred emails.
- **Provider behind a port.** Swapping SES for Postmark should touch one
  adapter, and the local development adapter writes to disk instead of sending.
