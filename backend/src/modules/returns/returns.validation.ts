import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";
import { RETURN_REASONS, RETURN_STATUS } from "./returns.model.js";

export const requestReturnSchema = Joi.object({
    orderId: Joi.string().custom(isValidIdObject).required(),
    items: Joi.array()
        .items(
            Joi.object({
                productId: Joi.string().custom(isValidIdObject).required(),
                quantity: Joi.number().integer().min(1).required(),
                reason: Joi.string()
                    .valid(...Object.values(RETURN_REASONS))
                    .required(),
            })
        )
        .min(1)
        .required(),
    comment: Joi.string().max(500).trim(),
}).required();

export const listReturnsSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
    status: Joi.string().valid(...Object.values(RETURN_STATUS)),
}).required();

export const returnIdSchema = Joi.object({
    returnId: Joi.string().custom(isValidIdObject).required(),
}).required();

export const decideSchema = Joi.object({
    returnId: Joi.string().custom(isValidIdObject).required(),
    approved: Joi.boolean().required(),
    note: Joi.string().max(500).trim(),
}).required();

export const inspectSchema = Joi.object({
    returnId: Joi.string().custom(isValidIdObject).required(),
    decisions: Joi.array()
        .items(
            Joi.object({
                productId: Joi.string().custom(isValidIdObject).required(),
                disposition: Joi.string().valid("restock", "damaged").required(),
            })
        )
        .min(1)
        .required(),
}).required();

export const refundSchema = Joi.object({
    returnId: Joi.string().custom(isValidIdObject).required(),
    reference: Joi.string().max(120).trim(),
    amount: Joi.number().min(0),
}).required();
