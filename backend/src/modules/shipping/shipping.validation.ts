import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const quoteSchema = Joi.object({
    country: Joi.string().min(1).max(2).required().trim(),
    subtotalCents: Joi.number().integer().min(0).required(),
    weightGrams: Joi.number().integer().min(0),
}).required();

export const createZoneSchema = Joi.object({
    name: Joi.string().min(2).max(40).required().trim(),
    countries: Joi.array().items(Joi.string().min(1).max(2)).min(1).required(),
    regions: Joi.array().items(Joi.string().max(40)),
}).required();

export const updateZoneSchema = Joi.object({
    zoneId: Joi.string().custom(isValidIdObject).required(),
    name: Joi.string().min(2).max(40).trim(),
    countries: Joi.array().items(Joi.string().min(1).max(2)).min(1),
    regions: Joi.array().items(Joi.string().max(40)),
    isActive: Joi.boolean(),
}).required();

export const zoneIdSchema = Joi.object({
    zoneId: Joi.string().custom(isValidIdObject).required(),
}).required();

export const createMethodSchema = Joi.object({
    zone: Joi.string().custom(isValidIdObject).required(),
    name: Joi.string().min(2).max(40).required().trim(),
    description: Joi.string().max(160).trim(),
    pricingType: Joi.string().valid("flat", "weight"),
    priceCents: Joi.number().integer().min(0).required(),
    perKiloCents: Joi.number().integer().min(0),
    minDeliveryDays: Joi.number().integer().min(0).required(),
    maxDeliveryDays: Joi.number().integer().min(0).required(),
    freeAboveCents: Joi.number().integer().min(0),
    position: Joi.number().integer().min(0),
}).required();

export const updateMethodSchema = Joi.object({
    methodId: Joi.string().custom(isValidIdObject).required(),
    name: Joi.string().min(2).max(40).trim(),
    description: Joi.string().max(160).trim(),
    pricingType: Joi.string().valid("flat", "weight"),
    priceCents: Joi.number().integer().min(0),
    perKiloCents: Joi.number().integer().min(0),
    minDeliveryDays: Joi.number().integer().min(0),
    maxDeliveryDays: Joi.number().integer().min(0),
    freeAboveCents: Joi.number().integer().min(0),
    isActive: Joi.boolean(),
    position: Joi.number().integer().min(0),
}).required();

export const methodIdSchema = Joi.object({
    methodId: Joi.string().custom(isValidIdObject).required(),
}).required();
