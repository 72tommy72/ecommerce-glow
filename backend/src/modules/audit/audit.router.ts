import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { listAuditSchema } from "./audit.validation.js";
import { listAuditLogs } from "./audit.controller.js";

const router = Router();

/**
 * GET /audit — read only, and there is no write endpoint on purpose.
 * Rows are written by services inside the transaction they describe.
 */
router.get(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.AUDIT_READ),
    isValid(listAuditSchema),
    listAuditLogs
);

export default router;
