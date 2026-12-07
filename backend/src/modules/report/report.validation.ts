import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const rangeSchema = Joi.object({
    days: Joi.number().integer().min(1).max(365),
    limit: Joi.number().integer().min(1).max(50),
}).required();

export const alsoBoughtSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
    limit: Joi.number().integer().min(1).max(20),
}).required();
