import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { fileUpload } from "../../middleware/upload.middleware.js";
import subCategoryRouter from "../subCategory/subCategory.router.js";
import {
    createCategorySchema,
    deleteCategorySchema,
    updateCategorySchema,
} from "./category.validation.js";
import {
    allCategories,
    createCategory,
    deleteCategory,
    updateCategory,
} from "./category.controller.js";

const router = Router();

/* ------------------------------ nested routes ----------------------------- */

router.use("/:categoryId/subCategory", subCategoryRouter);
// The product router used to be mounted here as well, exposing every product
// endpoint a second time under /category/:categoryId/product — including its
// own /category/:categoryId sub-path. Nothing called it, it was undocumented,
// and it doubled the surface that has to be secured and kept correct.
// Products are filtered with /product?category=<id>.

/* ------------------------------ category CRUD ----------------------------- */

/** POST /category/createCategory — admin only, multipart field: categoryImage. */
router.post(
    "/createCategory",
    isAuthenticated,
    requirePermission(PERMISSIONS.CATEGORY_WRITE),
    fileUpload().single("categoryImage"),
    isValid(createCategorySchema),
    createCategory
);

/** PATCH /category/:categoryId — admin only. */
router.patch(
    "/:categoryId",
    isAuthenticated,
    requirePermission(PERMISSIONS.CATEGORY_WRITE),
    fileUpload().single("categoryImage"),
    isValid(updateCategorySchema),
    updateCategory
);

/** DELETE /category/:categoryId — admin only. */
router.delete(
    "/:categoryId",
    isAuthenticated,
    requirePermission(PERMISSIONS.CATEGORY_WRITE),
    isValid(deleteCategorySchema),
    deleteCategory
);

/** GET /category — public. */
router.get("/", allCategories);

export default router;
