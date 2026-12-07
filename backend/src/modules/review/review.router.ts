import { Router } from "express";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { isValid } from "../../middleware/validation.middleware.js";
import {
    createReviewSchema,
    deleteReviewSchema,
    listReviewsSchema,
    updateReviewSchema,
} from "./review.validation.js";
import { allReviews, createReview, deleteReview, updateReview } from "./review.controller.js";

/** `mergeParams` exposes :productId from the product router. */
const router = Router({ mergeParams: true });

/** GET /product/:productId/review — public, paginated. */
router.get("/", isValid(listReviewsSchema), allReviews);

/** POST /product/:productId/review — one review per user per product. */
router.post("/", isAuthenticated, isValid(createReviewSchema), createReview);

/** PATCH /product/:productId/review/:reviewId — owner only. */
router.patch("/:reviewId", isAuthenticated, isValid(updateReviewSchema), updateReview);

/** DELETE /product/:productId/review/:reviewId — owner or admin. */
router.delete("/:reviewId", isAuthenticated, isValid(deleteReviewSchema), deleteReview);

export default router;
