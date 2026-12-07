import Joi from "joi";

/** NOTE: the discount ceiling used to be `max(1)`, rejecting every real value. */
const discountField = Joi.number().min(1).max(100).messages({
    "number.base": "Discount must be a number",
    "number.min": "Discount must be at least 1%",
    "number.max": "Discount cannot exceed 100%",
});

/** `"now"` is evaluated at validation time, not at server start-up. */
const expiryField = Joi.date().greater("now").messages({
    "date.base": "Expiry date must be a valid date",
    "date.greater": "Expiry date must be in the future",
});

const codeField = Joi.string().length(5).required().messages({
    "string.length": "Coupon code must be exactly 5 characters",
});

export const createCouponSchema = Joi.object({
    discount: discountField.required(),
    expiredAt: expiryField.required(),
}).required();

export const updateCouponSchema = Joi.object({
    discount: discountField,
    code: codeField,
    expiredAt: expiryField,
}).required();

export const deleteCouponSchema = Joi.object({
    code: codeField,
}).required();
