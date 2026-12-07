import Joi from "joi";

export const listSettingsSchema = Joi.object({
    group: Joi.string().max(30),
}).required();

export const updateSettingSchema = Joi.object({
    key: Joi.string().max(60).required(),
    value: Joi.any().required(),
}).required();

export const resetSettingSchema = Joi.object({
    key: Joi.string().max(60).required(),
}).required();
