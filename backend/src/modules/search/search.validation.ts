import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const searchSchema = Joi.object({
    keyword: Joi.string().max(80).trim(),
    category: Joi.string().custom(isValidIdObject),
    brand: Joi.string().custom(isValidIdObject),
    minPrice: Joi.number().min(0),
    maxPrice: Joi.number().min(0),
    minRating: Joi.number().min(1).max(5),
    inStock: Joi.boolean(),
    sort: Joi.string().valid("relevance", "newest", "price_asc", "price_desc", "rating", "bestselling"),
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
}).required();

export const suggestSchema = Joi.object({
    q: Joi.string().min(2).max(50).required().trim(),
}).required();
