import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import type { UploadedFiles } from "../../shared/types.js";
import { productService } from "./product.service.js";

export const createProduct = asyncHandler(async (req, res) => {
    const product = await productService.createProduct({
        body: req.body,
        files: req.files as UploadedFiles,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({ success: true, data: product });
});

export const updateProduct = asyncHandler(async (req, res) => {
    const product = await productService.updateProduct({
        productId: req.params.productId,
        userId: requireUser(req)._id,
        body: req.body,
        files: req.files as UploadedFiles,
    });

    return res.status(200).json({ success: true, data: product });
});

export const deleteProduct = asyncHandler(async (req, res) => {
    await productService.deleteProduct({
        productId: req.params.productId,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({
        success: true,
        data: "product deleted successfully",
    });
});

export const allProducts = asyncHandler(async (req, res) => {
    if (req.params.categoryId) {
        const products = await productService.listProductsByCategory(req.params.categoryId);
        return res.json({ success: true, products });
    }

    const { products, meta } = await productService.listProducts(req.query);

    // `message` holds the list for backward compatibility, `meta` is additive
    return res.json({ success: true, message: products, meta });
});

export const singleProduct = asyncHandler(async (req, res) => {
    const product = await productService.getProduct(req.params.productId);

    return res.json({ success: true, message: product });
});
