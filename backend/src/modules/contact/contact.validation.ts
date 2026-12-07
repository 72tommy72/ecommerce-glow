import Joi from "joi";

export const contactSchema = Joi.object({
    name: Joi.string().min(2).max(60).required().trim(),
    email: Joi.string().email({ tlds: { allow: false } }).required().trim(),
    subject: Joi.string().min(3).max(120).required().trim(),
    message: Joi.string().min(10).max(2000).required().trim(),
}).required();
