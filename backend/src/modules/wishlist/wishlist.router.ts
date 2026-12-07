import { Router } from "express";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { isValid } from "../../middleware/validation.middleware.js";
import { addToWishlistSchema, removeFromWishlistSchema } from "./wishlist.validation.js";
import { addToWishlist, getWishlist, removeFromWishlist } from "./wishlist.controller.js";

const router = Router();

/** GET /wishlist — products saved by the signed-in user. */
router.get("/", isAuthenticated, getWishlist);

/** POST /wishlist — add a product (idempotent, no duplicates). */
router.post("/", isAuthenticated, isValid(addToWishlistSchema), addToWishlist);

/** DELETE /wishlist/:productId — remove a product. */
router.delete(
    "/:productId",
    isAuthenticated,
    isValid(removeFromWishlistSchema),
    removeFromWishlist
);

export default router;
