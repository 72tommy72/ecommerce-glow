import { Router } from "express";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { isValid } from "../../middleware/validation.middleware.js";
import {
    dashboardStatsSchema,
    deleteReviewSchema,
    listReviewsSchema,
} from "./admin.validation.js";
import { allReviews, dashboardStats, deleteReview } from "./admin.controller.js";

const router = Router();

/** GET /admin/stats?days=30 — everything the dashboard screen needs. */
router.get(
    "/stats",
    isAuthenticated,
    requirePermission(PERMISSIONS.REPORT_READ),
    isValid(dashboardStatsSchema),
    dashboardStats
);

/** GET /admin/reviews — moderation feed across every product. */
router.get(
    "/reviews",
    isAuthenticated,
    requirePermission(PERMISSIONS.REVIEW_MODERATE),
    isValid(listReviewsSchema),
    allReviews
);

/** DELETE /admin/reviews/:reviewId — remove a review and refresh the rating. */
router.delete(
    "/reviews/:reviewId",
    isAuthenticated,
    requirePermission(PERMISSIONS.REVIEW_MODERATE),
    isValid(deleteReviewSchema),
    deleteReview
);

export default router;
