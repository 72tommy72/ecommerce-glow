import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const addToWishlistSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
}).required();

export const removeFromWishlistSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
}).required();
