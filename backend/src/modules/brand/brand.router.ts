import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { fileUpload } from "../../middleware/upload.middleware.js";
import { createBrandSchema, deleteBrandSchema, updateBrandSchema } from "./brand.validation.js";
import { allBrands, createBrand, deleteBrand, updateBrand } from "./brand.controller.js";

const router = Router();

/** POST /brand/createBrand — admin only, multipart field: BrandImage. */
router.post(
    "/createBrand",
    isAuthenticated,
    requirePermission(PERMISSIONS.BRAND_WRITE),
    fileUpload().single("BrandImage"),
    isValid(createBrandSchema),
    createBrand
);

/** PATCH /brand/:brandId — admin only. */
router.patch(
    "/:brandId",
    isAuthenticated,
    requirePermission(PERMISSIONS.BRAND_WRITE),
    fileUpload().single("BrandImage"),
    isValid(updateBrandSchema),
    updateBrand
);

/** DELETE /brand/:brandId — admin only. */
router.delete(
    "/:brandId",
    isAuthenticated,
    requirePermission(PERMISSIONS.BRAND_WRITE),
    isValid(deleteBrandSchema),
    deleteBrand
);

/** GET /brand — public. */
router.get("/", allBrands);

export default router;
