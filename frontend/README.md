# STUDIO — Storefront & Admin Console

React + TypeScript implementation of the **Monochrome Editorial** design
exported from Stitch, wired to the e-commerce API in `../backend`.

## Run

```bash
npm install
cp .env.example .env      # VITE_API_URL points at the API
npm run dev               # http://localhost:5173
```

To reach `/admin`, promote your account once from the backend folder:
`npm run create-admin you@mail.com`.

## Screen mapping — the 19 exported screens

**Storefront**

| Stitch screen | Route | File |
|---|---|---|
| `home_editorial` | `/` | `pages/Home.tsx` |
| `product_listing` | `/products` | `pages/Products.tsx` |
| `product_detail` | `/product/:productId` | `pages/ProductDetail.tsx` |
| `shopping_cart` | `/cart` | `pages/Cart.tsx` |
| `checkout_final_step` | `/checkout` | `pages/Checkout.tsx` |
| `order_confirmed` | `/order-confirmed` | `pages/OrderConfirmed.tsx` |
| `orders_studio` | `/orders` | `pages/Orders.tsx` |
| `order_details` | `/orders/:orderId` | `pages/OrderDetails.tsx` |

**Authentication & account**

| Stitch screen | Route | File |
|---|---|---|
| `login_studio` | `/login` | `pages/auth/Login.tsx` |
| `register_studio` | `/register` | `pages/auth/Register.tsx` |
| `forgot_password_studio` | `/forgot-password` | `pages/auth/ForgotPassword.tsx` |
| `reset_password_studio` | `/reset-password` | `pages/auth/ResetPassword.tsx` |
| `profile_studio` | `/account/profile` | `pages/account/Profile.tsx` |
| `security_studio` | `/account/security` | `pages/account/Security.tsx` |
| `system_states_studio` | `/auth/confirmed`, 404, loading | `pages/EmailConfirmed.tsx`, `pages/NotFound.tsx`, `components/Feedback.tsx` |

**Admin console**

| Stitch screen | Route | File |
|---|---|---|
| `admin_dashboard_studio` | `/admin` | `pages/admin/Dashboard.tsx` |
| `admin_products_studio` | `/admin/products` | `pages/admin/AdminProducts.tsx` |
| `admin_new_product_studio` | `/admin/products/new` and `/:productId` | `pages/admin/AdminProductForm.tsx` |
| `admin_orders_studio` | `/admin/orders` | `pages/admin/AdminOrders.tsx` |
| `admin_categories_brands_studio` | `/admin/catalog` | `pages/admin/AdminCatalog.tsx` |
| `admin_coupons_studio` | `/admin/coupons` | `pages/admin/AdminCoupons.tsx` |
| `admin_users_studio` | `/admin/users` | `pages/admin/AdminUsers.tsx` |
| `admin_reviews_studio` | `/admin/reviews` | `pages/admin/AdminReviews.tsx` |

> `my_orders` from the second batch was superseded by `orders_studio`, which
> moves the list inside the account navigation.

## Screens with no export

Built in the same visual language because the API supports them and the flow
breaks without them:

| Screen | Route | Why |
|---|---|---|
| Saved items | `/wishlist` | Wishlist endpoints existed with no UI |
| OAuth landing | `/auth/callback` | Receives the token after a social login |
| Admin order detail | `/admin/orders/:orderId` | The registry could change a status but never show what was ordered |
| Subcategories | `/admin/catalog`, third tab | Full CRUD existed, and the product form depends on it |
| Error screen | any route | A thrown component used to leave a blank white page |
| Journal | `/journal`, `/journal/:slug`, `/admin/journal` | The footer linked to it; now it has a backend |
| About · Contact | `/about`, `/contact` | Both were dead links in the exported footer |
| Terms · Privacy · Shipping | `/terms`, `/privacy`, `/shipping` | Same, and a shop cannot take money without them |
| Resend activation | `/resend-activation` | Re-registering resent the link, which nobody guesses |

Review authors can also edit and delete their own review from the product page —
those two endpoints had no controls attached to them.

## Design tokens

`tailwind.config.ts` carries the values from `monochrome_editorial/DESIGN.md`
verbatim, so the exported class names (`text-display-md`, `px-margin`,
`gap-gutter`, `border-outline-variant`, `editorial-image-container`, …) work
unchanged and a fresh export can be pasted straight in.

## Where the design was adapted

- **Card fields removed from checkout.** Card data is entered on Stripe's hosted
  page — collecting raw card numbers in your own form would put you outside PCI
  compliance. The block became a Card / Cash choice.
- **Review title dropped.** The API stores `rating` and `comment` only.
- **Product variants → quantity.** The API has no size or colour variants.
- **Reset password carries the email** from the previous step; the API needs it
  alongside the 5-digit code, and the exported screen has no email field.
- **Social buttons have no icons.** Material Symbols has no brand marks, and the
  export mapped Facebook to a QR-code glyph and X to a close icon.
- **"Processing" in the order tracker** means the payment is confirmed
  (`isPaid`, or cash on delivery).
- **Dashboard "System Status" panel** became *Orders by Status* — real data
  instead of a decorative placeholder.
- **Coupon codes are generated server-side**, so the create panel asks only for
  the discount and expiry.
- **Users screen stat cards** show Total / Online / New this week / Unconfirmed
  instead of the exported "Active Today" and "Pending Approval" placeholders.
- **User search filters the loaded page** — the API has no user search endpoint.
- **"Add New User", "Export Report", "Create Order"** were left out: accounts are
  created by signing up, and neither export nor manual order creation exists.
- **Admin "Analytics" and "Settings"** sidebar links were left out — no screens
  were exported for them.
