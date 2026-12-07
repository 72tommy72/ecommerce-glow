import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const historySchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
}).required();

export const adjustSchema = Joi.object({
    userId: Joi.string().custom(isValidIdObject).required(),
    amount: Joi.number().integer().min(1).required(),
    direction: Joi.string().valid("credit", "debit").required(),
    note: Joi.string().max(200).trim(),
}).required();

export const userIdSchema = Joi.object({
    userId: Joi.string().custom(isValidIdObject).required(),
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
}).required();
