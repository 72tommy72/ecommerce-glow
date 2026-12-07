import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

/**
 * NOTE: this file previously held a duplicate of the coupon schemas
 * that no cart route ever used.
 */
export const addToCartSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
    quantity: Joi.number().min(1).required(),
}).required();

export const removeFromCartSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
}).required();
