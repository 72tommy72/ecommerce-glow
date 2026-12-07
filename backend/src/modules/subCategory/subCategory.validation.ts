import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

/**
 * NOTE: the previous schemas required a `username` field while the controller
 * always read `name`, so every create/update request failed validation.
 * The field is now aligned with the model.
 */
export const createSubCategorySchema = Joi.object({
    name: Joi.string().min(3).max(30).required(),
    categoryId: Joi.string().custom(isValidIdObject).required(),
}).required();

export const updateSubCategorySchema = Joi.object({
    categoryId: Joi.string().custom(isValidIdObject).required(),
    subCategoryId: Joi.string().custom(isValidIdObject).required(),
    name: Joi.string().min(3).max(30),
}).required();

export const deleteSubCategorySchema = Joi.object({
    categoryId: Joi.string().custom(isValidIdObject).required(),
    subCategoryId: Joi.string().custom(isValidIdObject).required(),
}).required();
