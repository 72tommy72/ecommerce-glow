# 04 — Authorization

## The model

Three layers, all of which must pass:

1. **Authentication** — who is calling. Produces a user id and an effective
   permission set.
2. **Permission** — may this kind of actor perform this action at all.
   `order:refund`, `product:update`.
3. **Scope** — may this specific actor perform it on *this* resource. A seller
   holds `product:update`; that says nothing about whose product.

Code checks permissions, never role names. `if (user.role === 'admin')`
scattered across controllers is why adding a support tier turns into a
week of grep.

## Permission keys

Shaped `resource:action`. The vocabulary is deliberately small.

```
product:read      product:create    product:update    product:delete    product:publish
category:*        brand:*           media:*
inventory:read    inventory:adjust  inventory:transfer
order:read        order:read.any    order:create      order:update.status   order:cancel
payment:read      payment:refund
return:read       return:approve    return:reject     return:inspect
coupon:*          promotion:*
review:read       review:moderate   review:delete
user:read         user:update       user:suspend      user:delete
role:read         role:assign
seller:read       seller:verify     seller:suspend
payout:read       payout:approve
content:*         settings:*        report:read       audit:read
ticket:read       ticket:respond
```

`.any` suffixes mark the difference between reading your own and reading
everyone's — `order:read` is a customer permission, `order:read.any` is staff.
Encoding that as a separate permission rather than a scope exception keeps the
guard logic uniform.

## Roles

| Role | Holds | Deliberately excluded |
|---|---|---|
| **guest** | `product:read`, `category:read`, `brand:read`, `review:read` | Anything requiring identity |
| **customer** | Own orders, own returns, own reviews, cart, wishlist, wallet | Any `.any` permission |
| **seller** | Own catalogue, own inventory, own orders, own payouts | Other sellers' anything, pricing rules, refunds |
| **seller_staff** | Subset of seller, configurable per member | Payouts, seller settings |
| **support** | `order:read.any`, `order:update.status`, `payment:refund` (capped), `return:*`, `ticket:*`, `user:read` | Catalogue, pricing, roles, user deletion |
| **catalogue_manager** | `product:*`, `category:*`, `brand:*`, `media:*`, `content:*`, `inventory:adjust` | Anything touching money or users |
| **finance** | `payment:read`, `report:read`, `payout:*`, `order:read.any` | Every write outside payouts |
| **admin** | Everything, including `role:assign` | Nothing — which is why admin count is a metric worth watching |

Separating support from catalogue from finance is the point of the exercise.
One `admin` flag means the person who writes product copy can also refund to
their own card.

## Permission matrix

`✓` full · `◐` own resources only · `—` denied

| Action | guest | customer | seller | support | catalogue | finance | admin |
|---|---|---|---|---|---|---|---|
| Browse catalogue | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create product | — | — | ◐ | — | ✓ | — | ✓ |
| Publish product | — | — | ◐ | — | ✓ | — | ✓ |
| Adjust inventory | — | — | ◐ | — | ✓ | — | ✓ |
| Place order | — | ✓ | ✓ | — | — | — | ✓ |
| Read order | — | ◐ | ◐ | ✓ | — | ✓ | ✓ |
| Change order status | — | — | ◐ | ✓ | — | — | ✓ |
| Cancel order | — | ◐ | — | ✓ | — | — | ✓ |
| Issue refund | — | — | — | ✓ capped | — | ✓ | ✓ |
| Approve return | — | — | ◐ | ✓ | — | — | ✓ |
| Write review | — | ◐ | — | — | — | — | ✓ |
| Moderate review | — | — | — | ✓ | ✓ | — | ✓ |
| Manage coupons | — | — | — | — | ✓ | — | ✓ |
| Read users | — | ◐ | — | ✓ | — | — | ✓ |
| Suspend user | — | — | — | — | — | — | ✓ |
| Assign roles | — | — | — | — | — | — | ✓ |
| Approve payouts | — | — | — | — | — | ✓ | ✓ |
| Read audit log | — | — | — | — | — | ✓ | ✓ |
| Change settings | — | — | ◐ | — | — | — | ✓ |

The capped refund is a real constraint, not a note: support may refund up to a
configured amount per order and per day; above it, the request escalates to
finance. Most internal fraud is small and repeated.

## Scoping

Permission answers *what*; scope answers *which*. Scope is resolved in the
repository layer, not the controller:

- **Owner scope** — `user_id = currentUser.id`. Orders, reviews, addresses,
  returns.
- **Seller scope** — `seller_id IN currentUser.sellerIds`. Products, variants,
  stock, fulfilment groups, payouts.
- **Global** — no filter. Staff roles holding `.any`.

Placing this in the repository means a new controller cannot forget it. A guard
that must be remembered is a guard that will eventually not be.

## Resolution and caching

The effective permission set is the union of every role the user holds,
computed once and cached in Redis under `perms:{userId}` with a 15-minute TTL,
invalidated immediately on role change. The access token carries only the user
id and a token version — putting permissions in the JWT means a revoked
permission stays live until the token expires.

## Escalation guards

- No role may be granted a permission the granting actor does not hold.
- `role:assign` cannot be granted through the API at all; the first admin is
  seeded by a migration and further admins are assigned by an existing admin.
- Every role change writes an audit row with before and after, in the same
  transaction as the change.
- Actions holding `payment:refund` or `role:assign` require a step-up MFA
  challenge within the last 15 minutes.
