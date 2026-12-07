import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { rateLimiter } from "../../middleware/security.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { codeSchema, giftCardIdSchema, issueSchema, listSchema } from "./giftcard.validation.js";
import {
    checkGiftCard,
    deactivateGiftCard,
    issueGiftCard,
    listGiftCards,
    redeemGiftCard,
} from "./giftcard.controller.js";

const router = Router();

/**
 * Codes are bearer instruments, so both lookup endpoints are throttled hard:
 * without a limit they are a brute-force surface with money behind it.
 */
const codeLimiter = rateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "too many attempts, please try again shortly",
});

router.post("/check", codeLimiter, isValid(codeSchema), checkGiftCard);
router.post("/redeem", isAuthenticated, codeLimiter, isValid(codeSchema), redeemGiftCard);

router.get(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.GIFTCARD_READ),
    isValid(listSchema),
    listGiftCards
);

router.post(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.GIFTCARD_WRITE),
    isValid(issueSchema),
    issueGiftCard
);

router.delete(
    "/:giftCardId",
    isAuthenticated,
    requirePermission(PERMISSIONS.GIFTCARD_WRITE),
    isValid(giftCardIdSchema),
    deactivateGiftCard
);

export default router;
