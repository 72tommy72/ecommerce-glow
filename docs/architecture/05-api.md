# 05 — API Design

REST over HTTP, JSON, versioned at the path (`/api/v1`). Versioning at the path
rather than a header because a URL is copy-pasteable into a browser, a curl
command and a bug report, and every intermediary caches on it correctly.

## Conventions

**Resources are nouns, plural.** `/products`, `/orders/{id}/items`. Actions
that are not CRUD become sub-resources rather than verbs in the path:
`POST /orders/{id}/cancellation`, not `POST /orders/{id}/cancel`. It reads
worse and models better — the cancellation is a thing with a reason and an
actor, and one day you will want to read it back.

**Envelope.** Every success response is `{ data, meta? }`. Every error is
`{ error: { code, message, details? }, requestId }`. A client that has to
branch on response shape per endpoint is a client full of defensive parsing.

**Idempotency.** Any endpoint that can move money or create an order accepts
`Idempotency-Key`. Replaying returns the original response with
`Idempotency-Replayed: true`.

**Pagination.** Two kinds, chosen per endpoint:
- *Cursor* for anything a customer scrolls — products, reviews, feeds.
  `?cursor=…&limit=20`, response carries `meta.nextCursor`. Stable under
  insertion; offset is not, and page 3 skipping a row nobody notices is still
  wrong.
- *Offset* for admin tables where a total count and page numbers are the point.
  `?page=1&limit=50`, response carries `meta.total`.

**Filtering and sorting.** `?filter[status]=paid&filter[price][gte]=1000`,
`?sort=-created_at,name`. Whitelisted per endpoint; an unrecognised filter is
a 400, not a silent ignore, because silently ignoring a filter shows the
customer the wrong data confidently.

**Sparse fields.** `?fields=id,name,price` on read-heavy endpoints. Cheap to
implement at the serializer, and it removes most "the mobile app is slow"
tickets.

**Status codes.** 200 read and update · 201 create with `Location` · 202
accepted for async work · 204 delete · 400 validation · 401 unauthenticated ·
403 unauthorised · 404 not found *or hidden from you* · 409 conflict · 410
gone · 422 semantically invalid but well-formed · 429 rate limited with
`Retry-After` · 500 unexpected · 503 dependency down.

404-for-forbidden is deliberate on resources whose existence is itself
information: a seller probing `/orders/{uuid}` should not learn which ids exist.

## Error codes

Machine-readable, stable, namespaced. The message is for humans and may change;
the code may not.

```
AUTH_INVALID_CREDENTIALS     AUTH_TOKEN_EXPIRED        AUTH_MFA_REQUIRED
AUTH_EMAIL_NOT_VERIFIED      AUTH_REFRESH_REUSED

VALIDATION_FAILED            RESOURCE_NOT_FOUND        RESOURCE_CONFLICT
PERMISSION_DENIED            RATE_LIMITED

CART_ITEM_UNAVAILABLE        CART_QUANTITY_EXCEEDS_STOCK
CHECKOUT_PRICE_CHANGED       CHECKOUT_STOCK_UNAVAILABLE
COUPON_INVALID               COUPON_EXPIRED            COUPON_LIMIT_REACHED
ORDER_INVALID_TRANSITION     ORDER_NOT_CANCELLABLE
PAYMENT_FAILED               PAYMENT_ALREADY_CAPTURED  REFUND_EXCEEDS_CAPTURED
RETURN_WINDOW_CLOSED         RETURN_QUANTITY_EXCEEDED
INVENTORY_INSUFFICIENT
```

`VALIDATION_FAILED` carries `details` as an array of `{ field, code, message }`
so a form can highlight the right input instead of showing one banner.

## The surface

Only the shapes that carry a decision are spelled out; the rest follow the
conventions above.

### Auth

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | 201. Neutral response — never reveals whether the address exists |
| POST | `/auth/login` | Returns access token in the body, refresh token in an httpOnly cookie |
| POST | `/auth/refresh` | Reads the cookie, rotates, detects reuse |
| POST | `/auth/logout` | Revokes the presented refresh token |
| POST | `/auth/logout-all` | Revokes every family for the user |
| POST | `/auth/verify-email` | Single-use token |
| POST | `/auth/resend-verification` | Rate limited, neutral response |
| POST | `/auth/password/forgot` | Neutral response |
| POST | `/auth/password/reset` | Revokes all sessions on success |
| POST | `/auth/mfa/enrol` · `/auth/mfa/verify` | Step-up |

The access/refresh split matters: the access token is a bearer credential that
belongs in memory, and the refresh token is a cookie the JavaScript on the page
cannot read. Storing both in `localStorage` is the arrangement every XSS
tutorial ends with.

### Catalogue

```
GET    /products                    cursor paginated, filter, sort, facets
GET    /products/{slug}             404 if not published and caller is not owner
POST   /products                    seller or catalogue manager
PATCH  /products/{id}
POST   /products/{id}/publication   publish — a sub-resource, has an actor
DELETE /products/{id}/publication   unpublish
POST   /products/{id}/variants
PATCH  /variants/{id}
GET    /categories/tree             whole tree, cached hard
GET    /brands
POST   /media/upload-url            returns a pre-signed S3 URL, 201
```

### Cart and checkout

```
GET    /cart
POST   /cart/items                  { variantId, quantity }
PATCH  /cart/items/{id}
DELETE /cart/items/{id}
POST   /cart/coupon                 validate and attach, does not redeem
DELETE /cart/coupon
POST   /checkout/quote              addresses in, shipping options + tax + total out
POST   /checkout                    Idempotency-Key required. 201 order + payment session
```

`/checkout/quote` exists so the customer sees shipping and tax before
committing, and so the server — not the client — is the one that computed them.

### Orders

```
GET    /orders                      scoped: own, seller's group, or all
GET    /orders/{id}
POST   /orders/{id}/cancellation    { reason }
PATCH  /orders/{id}/status          staff and seller; validated transition
GET    /orders/{id}/invoice         PDF, signed URL
POST   /orders/{id}/returns         { items: [{ orderItemId, quantity, reasonCode }] }
```

### Returns, payments, sellers

```
GET    /returns                     scoped
POST   /returns/{id}/approval       { approved, note }
POST   /returns/{id}/receipt        goods arrived
POST   /returns/{id}/inspection     { restock | damage } per item → triggers refund
POST   /payments/{id}/refunds       Idempotency-Key, capped by permission
POST   /webhooks/stripe             raw body, signature verified
POST   /webhooks/carriers/{carrier}
GET    /sellers/me/payouts
POST   /sellers/{id}/verification   admin
```

## Validation

Class-validator DTOs at the boundary, `whitelist: true` and
`forbidNonWhitelisted: true`. Stripping unknown fields silently lets a client
believe a field was honoured; rejecting says so.

**Universal rules**

| Field kind | Rule |
|---|---|
| ids | UUID v4/v7 format |
| email | RFC-shaped, normalised to lowercase, max 254 |
| password | min 10 chars, checked against a breached-password list; no composition rules |
| money | positive integer, max 9 digits, currency from ISO-4217 whitelist |
| quantity | integer 1–999 |
| strings | trimmed, max length always declared, HTML stripped unless the field is rich text |
| phone | E.164 |
| dates | ISO-8601 with offset |
| pagination | `limit` 1–100, default 20; `cursor` opaque and signed |
| enums | validated against the enum, never free text |
| files | mime sniffed from content, not from the extension or the client's header; max 10 MB |

Composition rules ("one uppercase, one symbol") are dropped on purpose. They
push people toward `Password1!` and are worse than a length floor plus a
breach check.

**Rules with teeth, per endpoint**

- `POST /cart/items` — variant exists, product is active, quantity ≤ sellable.
- `POST /checkout` — cart not empty, every line still available, address
  belongs to the caller, coupon still valid, totals recomputed and compared
  against what the client last saw; a changed price returns
  `CHECKOUT_PRICE_CHANGED` with the new figures rather than charging silently.
- `PATCH /orders/{id}/status` — target status reachable from current, caller
  permitted for that specific transition.
- `POST /payments/{id}/refunds` — amount ≤ captured − refunded, within the
  caller's refund cap, MFA fresh.
- `POST /orders/{id}/returns` — lines delivered, within the window, quantity
  ≤ ordered − returned.
- `POST /products` — slug unique per seller, at least one variant, tax class
  exists, images belong to the caller.

## Documentation

Swagger generated from the DTOs and decorators, not written by hand — hand-kept
API docs are wrong within a sprint. Published at `/docs`, protected outside
production, with examples generated from the same fixtures the e2e tests use so
the documented request is provably a request that works.
