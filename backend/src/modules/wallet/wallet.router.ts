import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { adjustSchema, historySchema, userIdSchema } from "./wallet.validation.js";
import { adjustWallet, myWallet, userWallet } from "./wallet.controller.js";

const router = Router();

router.get("/", isAuthenticated, isValid(historySchema), myWallet);

router.post(
    "/adjust",
    isAuthenticated,
    requirePermission(PERMISSIONS.WALLET_ADJUST),
    isValid(adjustSchema),
    adjustWallet
);

router.get(
    "/:userId",
    isAuthenticated,
    requirePermission(PERMISSIONS.WALLET_ADJUST),
    isValid(userIdSchema),
    userWallet
);

export default router;
