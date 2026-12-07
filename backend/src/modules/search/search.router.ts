import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { rateLimiter } from "../../middleware/security.middleware.js";
import { searchSchema, suggestSchema } from "./search.validation.js";
import { searchProducts, suggestions } from "./search.controller.js";

const router = Router();

/** Search runs several aggregations per call, so it is throttled. */
const searchLimiter = rateLimiter({
    windowMs: 60 * 1000,
    max: 60,
    message: "slow down a moment",
});

router.get("/", searchLimiter, isValid(searchSchema), searchProducts);
router.get("/suggest", searchLimiter, isValid(suggestSchema), suggestions);

export default router;
