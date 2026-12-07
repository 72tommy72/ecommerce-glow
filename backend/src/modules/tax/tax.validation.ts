import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const createTaxClassSchema = Joi.object({
    name: Joi.string().min(2).max(40).required().trim(),
    code: Joi.string().min(2).max(20).required().trim(),
    isDefault: Joi.boolean(),
}).required();

export const taxClassIdSchema = Joi.object({
    taxClassId: Joi.string().custom(isValidIdObject).required(),
}).required();

export const createTaxRateSchema = Joi.object({
    taxClass: Joi.string().custom(isValidIdObject).required(),
    country: Joi.string().min(1).max(2).required().trim(),
    region: Joi.string().max(40).trim(),
    rate: Joi.number().min(0).max(100).required(),
    name: Joi.string().min(2).max(40).required().trim(),
}).required();

export const updateTaxRateSchema = Joi.object({
    rateId: Joi.string().custom(isValidIdObject).required(),
    rate: Joi.number().min(0).max(100),
    name: Joi.string().min(2).max(40).trim(),
    isActive: Joi.boolean(),
}).required();

export const rateIdSchema = Joi.object({
    rateId: Joi.string().custom(isValidIdObject).required(),
}).required();
