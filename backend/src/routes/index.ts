import type { Express, Router } from "express";
import authRouter from "../modules/auth/auth.router.js";
import { buildOAuthRouter } from "../modules/auth/oauth.router.js";
import userRouter from "../modules/user/user.router.js";
import adminRouter from "../modules/admin/admin.router.js";
import categoryRouter from "../modules/category/category.router.js";
import subCategoryRouter from "../modules/subCategory/subCategory.router.js";
import brandRouter from "../modules/brand/brand.router.js";
import productRouter from "../modules/product/product.router.js";
import couponRouter from "../modules/coupon/coupon.router.js";
import cartRouter from "../modules/cart/cart.router.js";
import orderRouter from "../modules/order/order.router.js";
import wishlistRouter from "../modules/wishlist/wishlist.router.js";
import postRouter from "../modules/post/post.router.js";
import contactRouter from "../modules/contact/contact.router.js";
import auditRouter from "../modules/audit/audit.router.js";
import healthRouter from "../modules/health/health.router.js";
import settingsRouter from "../modules/settings/settings.router.js";
import taxRouter from "../modules/tax/tax.router.js";
import shippingRouter from "../modules/shipping/shipping.router.js";
import returnsRouter from "../modules/returns/returns.router.js";
import notificationRouter from "../modules/notification/notification.router.js";
import loyaltyRouter from "../modules/loyalty/loyalty.router.js";
import walletRouter from "../modules/wallet/wallet.router.js";
import giftCardRouter from "../modules/giftcard/giftcard.router.js";
import searchRouter from "../modules/search/search.router.js";
import reportRouter from "../modules/report/report.router.js";

export interface ApiRoute {
    path: string;
    router: Router;
}

/** Single source of truth for the public url prefixes. */
export const API_ROUTES: readonly ApiRoute[] = Object.freeze([
    { path: "/auth", router: authRouter },
    { path: "/user", router: userRouter },
    { path: "/admin", router: adminRouter },
    { path: "/category", router: categoryRouter },
    { path: "/subCategory", router: subCategoryRouter },
    { path: "/brand", router: brandRouter },
    { path: "/product", router: productRouter },
    { path: "/coupon", router: couponRouter },
    { path: "/cart", router: cartRouter },
    { path: "/order", router: orderRouter },
    { path: "/wishlist", router: wishlistRouter },
    { path: "/post", router: postRouter },
    { path: "/contact", router: contactRouter },
    { path: "/audit", router: auditRouter },
    { path: "/health", router: healthRouter },
    { path: "/settings", router: settingsRouter },
    { path: "/tax", router: taxRouter },
    { path: "/shipping", router: shippingRouter },
    { path: "/returns", router: returnsRouter },
    { path: "/notification", router: notificationRouter },
    { path: "/loyalty", router: loyaltyRouter },
    { path: "/wallet", router: walletRouter },
    { path: "/giftcard", router: giftCardRouter },
    { path: "/search", router: searchRouter },
    { path: "/report", router: reportRouter },
]);

export const registerRoutes = (app: Express): void => {
    API_ROUTES.forEach(({ path, router }) => app.use(path, router));

    // built here (not at import time) so it sees the initialised passport
    app.use("/auth", buildOAuthRouter());
};
