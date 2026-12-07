import { Router } from "express";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { isValid } from "../../middleware/validation.middleware.js";
import {
    createCouponSchema,
    deleteCouponSchema,
    updateCouponSchema,
} from "./coupon.validation.js";
import { allCoupons, createCoupon, deleteCoupon, updateCoupon } from "./coupon.controller.js";

const router = Router();

/** POST /coupon — admin only. */
router.post(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.COUPON_WRITE),
    isValid(createCouponSchema),
    createCoupon
);

/** PATCH /coupon/:code — admin only. */
router.patch(
    "/:code",
    isAuthenticated,
    requirePermission(PERMISSIONS.COUPON_WRITE),
    isValid(updateCouponSchema),
    updateCoupon
);

/** DELETE /coupon/:code — admin only. */
router.delete(
    "/:code",
    isAuthenticated,
    requirePermission(PERMISSIONS.COUPON_WRITE),
    isValid(deleteCouponSchema),
    deleteCoupon
);

/**
 * GET /coupon — admin only.
 * It used to be public, which exposed every working discount code.
 */
router.get("/", isAuthenticated, requirePermission(PERMISSIONS.COUPON_READ), allCoupons);

export default router;
