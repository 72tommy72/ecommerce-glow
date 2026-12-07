import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";

export const listAuditSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    action: Joi.string().max(60),
    resourceType: Joi.string().max(40),
    actorId: Joi.string().custom(isValidIdObject),
}).required();
