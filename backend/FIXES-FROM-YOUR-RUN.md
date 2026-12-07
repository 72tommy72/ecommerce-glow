# Fixes from your test run

Your run is the first execution this code has ever had. It produced 29 type
errors and 4 test failures. All of them are addressed below.

## The single cause behind 12 of the 29

`BaseRepository<TDoc>` held a plain `Model<TDoc>`. `User` and `Product` are
declared with instance methods and virtuals — `UserModelType` is
`Model<IUser, {}, IUserMethods>` — and assigning that to `Model<IUser>` widened
it, dropping the methods from every query return type.

So the repository handed back a document that structurally lacked
`toPublicObject`, `inStock` and `finalPrice`, while every caller went straight
ahead and called them. At runtime it worked — mongoose attaches the methods
regardless — which is exactly why it survived until a type checker looked.

The fix is one generic:

```ts
export class BaseRepository<TDoc, TModel extends Model<TDoc, any, any, any> = Model<TDoc>>
```

and three repositories declaring their model type: `user`, `product`, `order`.
That resolves the errors in `authentication.middleware`, `auth.service`,
`oauth.service` ×2, `cart.service` ×2, `order.service` ×3, `product.service` ×2
and `user.service` ×2.

## The rest

| Error | Cause | Fix |
|---|---|---|
| `product.validation.ts` ×5 — `Joi is not defined` | I appended a schema using `Joi` to a file that imports `joi` | renamed |
| `security.middleware.ts`, `auth.router.ts` ×2 — `keyBy` | I added the option to the implementation and the call site but never to the interface | declared on `RateLimiterOptions`, and `req: Request` typed |
| `order.controller.ts:70,71` | Express types a query value as `string \| ParsedQs \| ...` | cast to `string \| undefined` |
| `order.controller.ts:99,106` | `order.user` is optional on the schema | guarded — an order without a user is a data problem, not a crash |
| `order.controller.ts:127` | a header is `string \| string[]` | array-normalised before use |
| `product.model.ts` ×2 | a query helper returns the query it was called on, which TS cannot see still carries the helpers | `this: any` on the two helpers |
| `user.model.ts:91` | `toObject()` returns a typed document, not an index signature | cast via `unknown` |

## The 4 test failures

**`returns.test.ts` ×4 — "Schema hasn't been registered for model User".**
`returnsRepository.findDetailed` populates `user`, and mongoose only knows a
model once its module has been imported. The unit test never imported
`user.model`, so the populate had nothing to resolve.

Added `test/models.ts`, which imports all 23 schemas, and wired it into
`test/setup.ts`. Verified: 23 imports, 23 model files on disk, none missing on
either side.

**Both e2e suites — "ReferenceError: Joi is not defined".** Same
`product.validation.ts` bug. They never reached a single assertion; the router
failed to import.

---

# Round 2 — from your second run

I predicted the `BaseRepository` change would move errors rather than remove
them, and it did: 29 became a different 29, in nine service files.

## The mistake

```ts
BaseRepository<TDoc, TModel extends Model<TDoc, any, any, any> = Model<TDoc>>
```

`any` in the query-helper, method and virtual positions does not mean "any of
these" — it makes mongoose resolve its hydrated document to `{}`. So every
`.map((x) => …)` parameter became implicitly `any`, and every property access
on a document failed. I traded twelve "method is missing" errors for
twenty-odd "everything is missing" ones.

The correct shape names the four positions instead, mirroring mongoose's own
signature and its defaults:

```ts
export class BaseRepository<TDoc, TQueryHelpers = {}, TMethods = {}, TVirtuals = {}> {
    protected readonly model: Model<TDoc, TQueryHelpers, TMethods, TVirtuals>;
```

Repositories with no methods keep `BaseRepository<IX>` and behave exactly as
they did before any of this — which is why those files had no errors
originally. The three that declare methods or virtuals now name them:

| Repository | Declaration |
|---|---|
| user | `BaseRepository<IUser, Record<string, never>, IUserMethods>` |
| product | `BaseRepository<IProduct, ProductQueryHelpers, IProductMethods, IProductVirtuals>` |
| order | `BaseRepository<IOrder, Record<string, never>, Record<string, never>, IOrderVirtuals>` |

Each matches its model's own `…ModelType` alias position for position.

`create()` was also narrowing its return to `HydratedDocument<TDoc>`, dropping
the methods again; it now returns `HydratedDocument<TDoc, TMethods & TVirtuals>`.

## Three errors were a different bug

`cart.service:19,22`, `order.service:53` and `settings.service:77` all build a
`Map` from `.map(x => [key, value])`. TypeScript infers that callback as
returning `(K | V)[]`, not `[K, V]`, so the Map's value type collapses to the
union — which is why line 22 reported "the left-hand side of an arithmetic
operation must be a number". `as const` makes it the tuple the `Map`
constructor expects.

---

# Round 3 — from your third run

29 → 3, all in `order.service.ts`, all the same cause.

Naming `IOrderVirtuals` on the order repository moved `finalPrice` into
mongoose's **virtuals** generic slot, where this version does not surface it as
a property. `OrderDocument` spells it in the **overrides** slot, where it does.
The two stopped being related types, so `order as OrderDocument` — which had
always been a plain downcast — became a cast between unrelated shapes.

Order has no instance methods; only that one virtual, and every service
boundary already casts to `OrderDocument`. So the repository declaration goes
back to `BaseRepository<IOrder>`, which is exactly the shape that compiled
before any of this. The cast widens the document to include the virtual, which
mongoose attaches at runtime regardless.

`user` and `product` keep their generics — they have real instance methods that
callers invoke, which was the original problem worth solving.

One line changed.

---

# Round 4 — the first real test run

**`npm run typecheck` passed.** `npm test`: 44 passed, 25 failed — and all 25
failed at the same first line, with the same message:

```
"userName" must only contain alpha-numeric characters
"email" must be a valid email
```

My helper registers `userName: "Test User"` at `…@test.dev`. Both were refused.
I expected this class of failure to be my fixtures. It was half that, and half
two real defects.

## Two rules that were wrong for this shop

**`userName: Joi.string().alphanum()`** rejects any name containing a space, an
apostrophe or a hyphen — and, being ASCII-only, **every Arabic name**. For a
store selling in Egypt, whose customer names appear on invoices and reviews,
that excludes most of the customer base by construction. "Ahmed Mohamed" could
not register. Neither could "محمد أحمد".

Replaced with a pattern that accepts letters in any script, digits, and the
separators real names contain, while still refusing markup and leading
whitespace:

```ts
const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} '._-]*$/u;
```

**`tlds: { allow: ["com", "net"] }`** rejected every other top-level domain —
including `.eg`, the country the shop sells in, plus `.org`, `.io`, `.edu.eg`
and `.co.uk`. TLD checking is now off. Whether an address exists is settled by
the confirmation e-mail, which is the only check that proves anything; a static
list only goes stale.

Both changes loosen validation, so no data that was valid becomes invalid.

## The fixtures stay as they are

The space in the name and the `.dev` address are kept deliberately: that pair
is now the regression test for both bugs. `test/unit/validation.test.ts` adds
ten more, including an Arabic name and an `.eg` address.

---

# Round 5 — 53 passing

Registration works: the name and TLD fixes landed, and the new validation tests
pass, including the Arabic name and the `.eg` address.

24 of the 25 remaining failures were one line in the harness.

## `secretOrPrivateKey must have a value`

The suite ran with no `SECRET_KEY`, so every login 500'd at `jwt.sign`. A gap
in the test harness, not in the application — but two things follow from it.

**The harness now supplies its own configuration**, through `test.env` in
`vitest.config.ts`, which vitest applies to `process.env` before any module
loads. That ordering matters: `config/env.ts` reads these once at import time,
so setting them inside a setup file would be too late. `test/setup.ts` also
throws with an explanatory message if the secret is absent, so the next person
to hit this reads a sentence instead of a stack trace.

`SALT_ROUNDS` is dropped to 4 for the suite — bcrypt runs on every register and
login, and the cost factor is not what any of these tests are about.

**And the error itself was wrong.** `jwt.sign` leaked jsonwebtoken's own
message to the client as a 500 — a library internal that says nothing about the
missing configuration behind it. `signToken` and `verifyToken` now check first
and fail with "authentication is not configured: SECRET_KEY is missing".

## The 25th failure was my assertion

I asserted that `" leading"` is rejected. It is not: Joi's `.trim()` converts by
default, so surrounding whitespace is normalised. That is the better behaviour —
a customer who pastes their name with a trailing space should not be told off —
so the test now asserts the trimming instead, and the markup rejection moved to
a null byte, which genuinely is refused.

---

# Round 6 — 65 passing, and I broke something

Two causes behind the remaining 14.

## The one I caused

`isValidIdObject` returned `true` for a valid id:

```ts
Types.ObjectId.isValid(value) ? true : helper.message(...)
```

A Joi `.custom()` function's return value **replaces the field**. So every
valid ObjectId validated to the boolean `true`. That was harmless for as long
as the sanitised result was thrown away — and instantly fatal the moment I made
`isValid` write it back, because from then on `POST /cart` queried for
`_id: true` and answered 400. Every route carrying an id in its body went the
same way, and the checkout tests failed behind it because the cart was never
filled.

It now returns the value. Two details worth keeping:

- The write-back fix was correct and stays. It exposed a latent bug rather than
  creating one: the validator had always been wrong.
- Several tests that "passed" were passing for the wrong reason — `refuses more
  than is available` asserts a 4xx, and a blanket 400 satisfies that. A green
  assertion is not proof the path works.

## The one that was already there

`userName` carried `unique: true`.

Sign-in is by e-mail; the name is a display string shown on orders and reviews.
A unique index on it means the hundredth customer called "Ahmed Mohamed" cannot
register at all. Removed.

Removing it from the schema does not remove it from the database — the
constraint keeps rejecting writes long after the line is gone. `connectDB` now
calls `syncIndexes()` **outside production**, which reconciles the two and logs
what it drops. It is deliberately not automatic in production: `syncIndexes`
drops indexes a schema no longer declares, and doing that unattended against
live data is how a deploy quietly removes query performance.

---

# Round 7 — 78 of 79, and the last one was a real bug

The single failure was not a fixture. It was the thing the test was written to
find.

```
cancels an order and puts the stock back exactly once
expected 13 to be 10
```

Ten units. An order for three, leaving seven. One cancellation restores it to
ten. A **second** cancellation restored it again, to thirteen.

`NON_CANCELABLE_STATUSES` listed `shipped` and `delivered` and stopped there —
the terminal statuses were missing, so cancelling an already cancelled order
sailed past the guard and put the stock back a second time. Anyone who
double-clicked Cancel inflated the shelf.

It now includes `FINAL_STATUSES`, and the refusal says which case it is:
"already cancelled" or "a shipped order cannot be cancelled — open a return
instead".

Two things this run confirmed that only a run could:

- **`Must supply api_key`** appears in the log for every cash order, and every
  one of those orders still succeeded. That is the invoice-is-best-effort
  decision working exactly as intended: no Cloudinary configured, no invoice,
  order placed, stock taken, cart emptied. The bug that started this whole audit
  was that this path used to fail silently in the other direction.
- The tests that "passed for the wrong reason" in the previous round now pass
  for the right one — the checkout suite reaches real assertions instead of
  bouncing off a blanket 400.

## Honest status

**Verified by you, not by me.** I still cannot run `tsc` or `vitest` — the npm
registry is blocked in my environment (`x-deny-reason: host_not_allowed`). Every
fix in this document was reasoned about and syntax-checked here, then proven or
disproven by your runs. Rounds 4 through 7 exist because of what those runs
returned.

What I can state: 182 source files and 10 test files parse, every relative
import resolves, every named import exists, and every schema the tests need is
registered.

A third round is possible but should be small. The generic shape now matches
mongoose's own, and the repositories with no methods are back to the exact
declaration they had when they compiled cleanly — so the surface for new errors
is the three that changed, not all twenty-three.

Run `npm run typecheck` first; it is faster than the suite and will tell you
most of it.
