import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const issueSchema = Joi.object({
    amount: Joi.number().integer().min(1).required(),
    currency: Joi.string().length(3).uppercase(),
    issuedTo: Joi.string().custom(isValidIdObject),
    expiresAt: Joi.date().greater("now"),
}).required();

export const codeSchema = Joi.object({
    code: Joi.string().min(8).max(24).required().trim(),
}).required();

export const listSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
}).required();

export const giftCardIdSchema = Joi.object({
    giftCardId: Joi.string().custom(isValidIdObject).required(),
}).required();
