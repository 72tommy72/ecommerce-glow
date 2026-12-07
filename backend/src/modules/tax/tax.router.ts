import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import {
    createTaxClassSchema,
    createTaxRateSchema,
    rateIdSchema,
    taxClassIdSchema,
    updateTaxRateSchema,
} from "./tax.validation.js";
import {
    createTaxClass,
    createTaxRate,
    deleteTaxClass,
    deleteTaxRate,
    listTaxClasses,
    listTaxRates,
    updateTaxRate,
} from "./tax.controller.js";

const router = Router();

const guard = [isAuthenticated, requirePermission(PERMISSIONS.TAX_WRITE)];

router.get("/classes", ...guard, listTaxClasses);
router.post("/classes", ...guard, isValid(createTaxClassSchema), createTaxClass);
router.delete("/classes/:taxClassId", ...guard, isValid(taxClassIdSchema), deleteTaxClass);

router.get("/rates", ...guard, listTaxRates);
router.post("/rates", ...guard, isValid(createTaxRateSchema), createTaxRate);
router.patch("/rates/:rateId", ...guard, isValid(updateTaxRateSchema), updateTaxRate);
router.delete("/rates/:rateId", ...guard, isValid(rateIdSchema), deleteTaxRate);

export default router;
