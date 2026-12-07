import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";
import { GENDERS, USER_ROLES } from "../../shared/constants.js";

/** Same reasoning as the auth module — see the note there. */
const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} '._-]*$/u;

/** Same reasoning as the auth module: length, not composition. */
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export const updateProfileSchema = Joi.object({
    userName: Joi.string().pattern(NAME_PATTERN).min(3).max(30).trim(),
    phone: Joi.string()
        .length(11)
        .regex(/^01[0125][0-9]{8}$/)
        .messages({ "string.pattern.base": "Phone must be a valid Egyptian number" }),
    gender: Joi.string().valid(...Object.values(GENDERS)),
})
    .or("userName", "phone", "gender")
    .required();

export const changePasswordSchema = Joi.object({
    oldPassword: Joi.string().required(),
    newPassword: Joi.string()
        .min(MIN_PASSWORD_LENGTH)
        .max(MAX_PASSWORD_LENGTH)
        .required()
        .messages({
            "string.min": `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        }),
    confirmPassword: Joi.string()
        .valid(Joi.ref("newPassword"))
        .required()
        .messages({ "any.only": "Passwords must match" }),
}).required();

export const listUsersSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
}).required();

export const changeRoleSchema = Joi.object({
    userId: Joi.string().custom(isValidIdObject).required(),
    role: Joi.string()
        .valid(...Object.values(USER_ROLES))
        .required(),
}).required();
