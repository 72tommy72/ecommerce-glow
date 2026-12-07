import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { adjustSchema, historySchema } from "./loyalty.validation.js";
import { adjustPoints, myPoints, userPoints } from "./loyalty.controller.js";

const router = Router();

/** GET /loyalty — the caller's own balance and ledger. */
router.get("/", isAuthenticated, isValid(historySchema), myPoints);

/** POST /loyalty/adjust — a manual correction, always audited. */
router.post(
    "/adjust",
    isAuthenticated,
    requirePermission(PERMISSIONS.LOYALTY_ADJUST),
    isValid(adjustSchema),
    adjustPoints
);

router.get(
    "/:userId",
    isAuthenticated,
    requirePermission(PERMISSIONS.LOYALTY_ADJUST),
    isValid(historySchema),
    userPoints
);

export default router;
