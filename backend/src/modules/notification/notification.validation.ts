import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const feedSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
}).required();

export const markReadSchema = Joi.object({
    notificationId: Joi.string().custom(isValidIdObject).required(),
}).required();

export const historySchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    template: Joi.string().max(60),
    status: Joi.string().valid("pending", "sent", "failed", "suppressed"),
}).required();
