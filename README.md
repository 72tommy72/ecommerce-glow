# STUDIO — Minimalist E-commerce (TypeScript)

Full stack project, end to end in TypeScript: an Express + MongoDB API and a
React storefront with an admin console, built on the **Monochrome Editorial**
design system exported from Stitch.

```
backend/    Express + Mongoose API — 57 endpoints, layered per module
frontend/   React + Vite + Tailwind — 24 screens
```

## Quick start

**1. API**

```bash
cd backend
npm install
cp .env.example .env          # fill CONNECTED_WITH_DB, SECRET_KEY, CLOUD_*, EMAIL/PASS
npm run dev                   # http://localhost:3000
npm run create-admin you@mail.com
npm run seed                  # optional: a starter catalogue to look at
```

The Stitch screens carry their placeholder photography inside the markup, but
this app reads every image from the database — so a fresh install renders empty
grids until a catalogue exists. `npm run seed` inserts 3 categories, 6
subcategories, 4 brands and 12 products using grayscale placeholder images, and
`npm run seed -- --reset` clears them again. Real products are added from
`/admin/products/new`, which uploads to Cloudinary.

**2. Storefront**

```bash
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:3000
npm run dev                   # http://localhost:5173
```

The defaults already line up: `ALLOWED_ORIGINS` includes `localhost:5173`,
Stripe returns to `FRONTEND_URL/order/success`, the activation e-mail lands on
`/auth/confirmed`, and OAuth redirects to `/auth/callback?token=…`.

## Scripts

| Backend | |
|---|---|
| `npm run dev` | tsx watch, no build step |
| `npm run build` | `tsc` → `dist/` |
| `npm start` | run the compiled build |
| `npm run typecheck` | types only |
| `npm run create-admin <email>` | promote an account to admin |
| `npm run seed` | insert a starter catalogue (`-- --reset` to clear it) |

| Frontend | |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | typecheck + production bundle |
| `npm run preview` | serve the build |

## Routes

| Area | Routes |
|---|---|
| Shop | `/` · `/products` · `/product/:id` |
| Editorial | `/journal` · `/journal/:slug` · `/about` · `/contact` |
| Policies | `/terms` · `/privacy` · `/shipping` |
| Buying | `/cart` · `/checkout` · `/order-confirmed` |
| Account | `/account/profile` · `/account/security` · `/orders` · `/orders/:id` · `/wishlist` |
| Auth | `/login` · `/register` · `/forgot-password` · `/reset-password` · `/resend-activation` · `/auth/callback` · `/auth/confirmed` |
| Admin | `/admin` · `/admin/products` · `/admin/products/new` · `/admin/products/:id` · `/admin/orders` · `/admin/orders/:id` · `/admin/catalog` · `/admin/coupons` · `/admin/users` · `/admin/reviews` · `/admin/journal` |

## TypeScript notes

- **Backend** — `NodeNext` modules, so relative imports keep the `.js`
  extension; `src/types/express.d.ts` augments `Request` with `user` and
  `token`, and `src/shared/requireUser.ts` narrows that optional user at the
  top of each protected controller instead of scattering non-null assertions.
- **Frontend** — `Bundler` resolution, so imports carry no extension.
  `src/types/models.ts` holds the domain types, `src/lib/errors.ts` turns the
  `unknown` of a `catch` block into a message, and `src/lib/api.ts` wraps the
  API's inconsistent envelope keys (`data` / `result` / `results`) behind one
  typed `unwrap<T>`.

Both projects pass `tsc --noEmit` under `strict`.

## Documentation

| File | Contents |
|---|---|
| `backend/REFACTOR-PHASE-1.md` | Restructure into controller / service / repository, and the 32 bugs found |
| `backend/REFACTOR-PHASE-2.md` | Reviews module and the API changes a front-end needs |
| `backend/REFACTOR-PHASE-3-4.md` | Social login, profiles, wishlist, webhook, admin endpoints |
| `backend/FRONTEND-GUIDE.md` | Endpoint reference and response shapes |
| `frontend/README.md` | Screen mapping and where the design was adapted |
| Swagger | `http://localhost:3000/swagger-docs` |

## Config files, not just code

`tsc` only sees what `tsconfig.json` includes, so the build config is checked by
hand: `postcss.config.js` stays JavaScript on purpose (PostCSS needs `ts-node`
to read a `.ts` config), Tailwind scans `src/**/*.{ts,tsx}`, and the Dockerfile
compiles before it starts. If you rename or move any of those, nothing will
fail to typecheck — it will fail at boot.

## Not verified at runtime

The code was written and typechecked without network access, so
`npm install` never ran here. Two areas are worth watching on first boot:
X (Twitter) OAuth 1.0a keeps its request tokens in memory rather than in
`express-session`, and the Stripe webhook needs
`stripe listen --forward-to localhost:3000/order/webhook` to be exercised.
