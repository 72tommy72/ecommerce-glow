import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const createBrandSchema = Joi.object({
    name: Joi.string().min(4).max(15).required().trim(),
    /** Optional link to the category this brand belongs to. */
    categoryId: Joi.string().custom(isValidIdObject),
}).required();

export const updateBrandSchema = Joi.object({
    name: Joi.string().min(4).max(15).trim(),
    categoryId: Joi.string().custom(isValidIdObject),
    brandId: Joi.string().custom(isValidIdObject).required(),
}).required();

export const deleteBrandSchema = Joi.object({
    brandId: Joi.string().custom(isValidIdObject).required(),
}).required();
