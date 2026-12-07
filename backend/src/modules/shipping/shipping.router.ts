import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import {
    createMethodSchema,
    createZoneSchema,
    methodIdSchema,
    quoteSchema,
    updateMethodSchema,
    updateZoneSchema,
    zoneIdSchema,
} from "./shipping.validation.js";
import {
    createMethod,
    createZone,
    deleteMethod,
    deleteZone,
    listMethods,
    listZones,
    quoteShipping,
    updateMethod,
    updateZone,
} from "./shipping.controller.js";

const router = Router();

const guard = [isAuthenticated, requirePermission(PERMISSIONS.SHIPPING_WRITE)];

/** GET /shipping/quote — public, so the cart can show delivery before sign-in. */
router.get("/quote", isValid(quoteSchema), quoteShipping);

router.get("/zones", ...guard, listZones);
router.post("/zones", ...guard, isValid(createZoneSchema), createZone);
router.patch("/zones/:zoneId", ...guard, isValid(updateZoneSchema), updateZone);
router.delete("/zones/:zoneId", ...guard, isValid(zoneIdSchema), deleteZone);

router.get("/methods", ...guard, listMethods);
router.post("/methods", ...guard, isValid(createMethodSchema), createMethod);
router.patch("/methods/:methodId", ...guard, isValid(updateMethodSchema), updateMethod);
router.delete("/methods/:methodId", ...guard, isValid(methodIdSchema), deleteMethod);

export default router;
