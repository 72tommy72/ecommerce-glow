import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { alsoBoughtSchema, rangeSchema } from "./report.validation.js";
import {
    alsoBought,
    categoriesReport,
    customersReport,
    productsReport,
    salesReport,
} from "./report.controller.js";

const router = Router();

const guard = [isAuthenticated, requirePermission(PERMISSIONS.REPORT_READ)];

/** GET /report/also-bought/:productId — public, it drives the product page. */
router.get("/also-bought/:productId", isValid(alsoBoughtSchema), alsoBought);

router.get("/sales", ...guard, isValid(rangeSchema), salesReport);
router.get("/products", ...guard, isValid(rangeSchema), productsReport);
router.get("/customers", ...guard, isValid(rangeSchema), customersReport);
router.get("/categories", ...guard, isValid(rangeSchema), categoriesReport);

export default router;
