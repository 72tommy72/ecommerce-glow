import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import {
    decideSchema,
    inspectSchema,
    listReturnsSchema,
    refundSchema,
    requestReturnSchema,
    returnIdSchema,
} from "./returns.validation.js";
import {
    decideReturn,
    inspectReturn,
    listReturns,
    receiveReturn,
    refundReturn,
    requestReturn,
    singleReturn,
} from "./returns.controller.js";

const router = Router();

/** POST /returns — a customer opens a request against their own order. */
router.post("/", isAuthenticated, isValid(requestReturnSchema), requestReturn);

/** GET /returns — scoped: own for a customer, all for staff. */
router.get("/", isAuthenticated, isValid(listReturnsSchema), listReturns);

router.get("/:returnId", isAuthenticated, isValid(returnIdSchema), singleReturn);

/** The staff side of the lifecycle. Each step is a separate decision. */
router.post(
    "/:returnId/decision",
    isAuthenticated,
    requirePermission(PERMISSIONS.RETURN_DECIDE),
    isValid(decideSchema),
    decideReturn
);

router.post(
    "/:returnId/receipt",
    isAuthenticated,
    requirePermission(PERMISSIONS.RETURN_DECIDE),
    isValid(returnIdSchema),
    receiveReturn
);

router.post(
    "/:returnId/inspection",
    isAuthenticated,
    requirePermission(PERMISSIONS.RETURN_DECIDE),
    isValid(inspectSchema),
    inspectReturn
);

/**
 * POST /returns/:returnId/refund — finance only.
 * Deciding a return and moving money are different permissions on purpose.
 */
router.post(
    "/:returnId/refund",
    isAuthenticated,
    requirePermission(PERMISSIONS.PAYMENT_REFUND),
    isValid(refundSchema),
    refundReturn
);

export default router;
