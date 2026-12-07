import joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";
import { ORDER_STATUS } from "../../shared/constants.js";

/**
 * Creating an order.
 *
 * `country` and `shippingMethodId` are optional so existing clients keep
 * working; without a country no shipping zone and no tax rate can be resolved,
 * and both fall back to zero.
 */
export const createOrderSchema = joi.object({
    address: joi.string().min(10).max(300).required(),
    country: joi.string().length(2).uppercase(),
    shippingMethodId: joi.string().custom(isValidIdObject),
    coupon: joi.string().max(5),
    phone: joi.string().length(11).regex(/^01[0125][0-9]{8}$/).required(),
    payment: joi.string().valid("cash", "visa").required(),
}).required();

/** Any route that addresses one order by id. */
export const orderIdSchema = joi.object({
    orderId: joi.string().custom(isValidIdObject).required(),
}).required();

/** The admin order registry. */
export const listAllOrdersSchema = joi.object({
    page: joi.number().integer().min(1),
    limit: joi.number().integer().min(1).max(100),
    status: joi.string().valid(...Object.values(ORDER_STATUS)),
    isPaid: joi.boolean(),
}).required();

/**
 * Validation schema for changing the status of an order (admin)
 */
export const updateOrderStatusSchema = joi.object({
    orderId: joi.string().custom(isValidIdObject).required(),
    status: joi.string().valid(...Object.values(ORDER_STATUS)).required(),
}).required();
