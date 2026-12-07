import { Router } from "express";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { isValid } from "../../middleware/validation.middleware.js";
import { fileUpload } from "../../middleware/upload.middleware.js";
import {
    createSubCategorySchema,
    deleteSubCategorySchema,
    updateSubCategorySchema,
} from "./subCategory.validation.js";
import {
    allSubCategories,
    createSubCategory,
    deleteSubCategory,
    updateSubCategory,
} from "./subCategory.controller.js";

/** `mergeParams` exposes :categoryId when mounted under the category router. */
const router = Router({ mergeParams: true });

/** POST /category/:categoryId/subCategory — admin only, multipart field: subCategory. */
router.post(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.CATEGORY_WRITE),
    fileUpload().single("subCategory"),
    isValid(createSubCategorySchema),
    createSubCategory
);

/** PATCH /category/:categoryId/subCategory/:subCategoryId — admin only. */
router.patch(
    "/:subCategoryId",
    isAuthenticated,
    requirePermission(PERMISSIONS.CATEGORY_WRITE),
    fileUpload().single("subCategory"),
    isValid(updateSubCategorySchema),
    updateSubCategory
);

/** DELETE /category/:categoryId/subCategory/:subCategoryId — admin only. */
router.delete(
    "/:subCategoryId",
    isAuthenticated,
    requirePermission(PERMISSIONS.CATEGORY_WRITE),
    isValid(deleteSubCategorySchema),
    deleteSubCategory
);

/** GET /subCategory — public. */
router.get("/", allSubCategories);

export default router;
