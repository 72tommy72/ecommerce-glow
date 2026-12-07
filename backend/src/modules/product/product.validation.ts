import joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

/**
 * Create Product Validation Schema
 * Validates the required fields when creating a new product:
 * - name: String (2-20 chars)
 * - description: Optional string
 * - availableItems: Number (min 1)
 * - price: Number (min 1)
 * - discount: Optional number (1-100)
 * - category: Valid ObjectId
 * - subCategory: Valid ObjectId
 * - brand: Valid ObjectId
 */
export const createProductSchema = joi.object({
    categoryId: joi.string().custom(isValidIdObject),
    name: joi.string().min(2).max(50).required(),
    description: joi.string(),
    availableItems: joi.number().min(1).required(),
    price: joi.number().min(1).required(),
    discount: joi.number().min(1).max(100),
    category: joi.string().custom(isValidIdObject),
    subCategory: joi.string().custom(isValidIdObject),
    brand: joi.string().custom(isValidIdObject)
}).required();

// ====================================

/**
 * Delete Product Validation Schema
 * Validates the product ID when deleting a product
 * - productId: Must be a valid MongoDB ObjectId
 */
export const deleteProductSchema = joi.object({
    productId: joi.string().custom(isValidIdObject),
    /** present when the router is mounted under /category/:categoryId/product */
    categoryId: joi.string().custom(isValidIdObject)
});

/**
 * Update Product Validation Schema
 * Every field is optional — a request that only replaces images is valid.
 */
export const updateProductSchema = joi.object({
    productId: joi.string().custom(isValidIdObject).required(),
    name: joi.string().min(2).max(50),
    description: joi.string().allow(''),
    availableItems: joi.number().min(1),
    price: joi.number().min(1),
    discount: joi.number().min(1).max(100),
    category: joi.string().custom(isValidIdObject),
    subCategory: joi.string().custom(isValidIdObject),
    brand: joi.string().custom(isValidIdObject),
    categoryId: joi.string().custom(isValidIdObject)
});

export const productsByCategorySchema = joi.object({
    categoryId: joi.string().custom(isValidIdObject).required(),
    page: joi.number().integer().min(1),
    limit: joi.number().integer().min(1).max(100),
    sort: joi.string().max(40),
}).required();
