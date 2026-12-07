import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const historySchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
}).required();

export const adjustSchema = Joi.object({
    userId: Joi.string().custom(isValidIdObject).required(),
    points: Joi.number().integer().invalid(0).required(),
    note: Joi.string().max(200).trim(),
}).required();
