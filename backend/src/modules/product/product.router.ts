import { Router } from "express";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { isValid } from "../../middleware/validation.middleware.js";
import { fileUpload } from "../../middleware/upload.middleware.js";
import reviewRouter from "../review/review.router.js";
import {
    createProductSchema,
    deleteProductSchema,
    updateProductSchema,
    productsByCategorySchema,
} from "./product.validation.js";
import {
    allProducts,
    createProduct,
    deleteProduct,
    singleProduct,
    updateProduct,
} from "./product.controller.js";

const router = Router({ mergeParams: true });

/** Reviews live under a product: /product/:productId/review */
router.use("/:productId/review", reviewRouter);

/** POST /product — admin only, multipart fields: defaultImage + subImages. */
router.post(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.PRODUCT_CREATE),
    fileUpload().fields([
        { name: "defaultImage", maxCount: 1 },
        { name: "subImages", maxCount: 3 },
        { name: "subdefaultImage", maxCount: 3 },
    ]),
    isValid(createProductSchema),
    createProduct
);

/** PATCH /product/:productId — admin only, images are optional. */
router.patch(
    "/:productId",
    isAuthenticated,
    requirePermission(PERMISSIONS.PRODUCT_UPDATE),
    fileUpload().fields([
        { name: "defaultImage", maxCount: 1 },
        { name: "subImages", maxCount: 3 },
        { name: "subdefaultImage", maxCount: 3 },
    ]),
    isValid(updateProductSchema),
    updateProduct
);

/** DELETE /product/:productId — admin only. */
router.delete(
    "/:productId",
    isAuthenticated,
    requirePermission(PERMISSIONS.PRODUCT_DELETE),
    isValid(deleteProductSchema),
    deleteProduct
);

/** GET /product — public, supports ?page= &sort= &fields= plus schema filters. */
router.get("/", allProducts);

/** GET /product/category/:categoryId — public. */
router.get("/category/:categoryId", isValid(productsByCategorySchema), allProducts);

/** GET /product/single/:productId — public. */
router.get("/single/:productId", isValid(deleteProductSchema), singleProduct);

export default router;
