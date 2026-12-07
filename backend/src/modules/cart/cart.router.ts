import { Router } from "express";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { isValid } from "../../middleware/validation.middleware.js";
import { addToCartSchema, removeFromCartSchema } from "./cart.validation.js";
import { addToCart, deleteFromCart, getCart } from "./cart.controller.js";

const router = Router();

/** POST /cart — add a product (or update its quantity). */
router.post("/", isAuthenticated, isValid(addToCartSchema), addToCart);

/** DELETE /cart — remove a product from the cart. */
router.delete("/", isAuthenticated, isValid(removeFromCartSchema), deleteFromCart);

/** GET /cart — return the current user cart. */
router.get("/", isAuthenticated, getCart);

export default router;
