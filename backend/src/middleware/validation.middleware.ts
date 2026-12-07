import type { RequestHandler } from "express";
import { Types } from "mongoose";
import type { CustomHelpers, ObjectSchema } from "joi";
import { AppError } from "../shared/appError.js";

/** Joi custom validator for mongo object ids. */
/**
 * Returns the value, not `true`.
 *
 * A Joi `.custom()` function's return value *replaces* the field. Returning
 * `true` meant a valid id validated to the boolean `true` — invisible for as
 * long as the sanitised result was discarded, and instantly fatal once it was
 * written back: every route carrying an id in its body started querying for
 * `_id: true` and answering 400.
 */
export const isValidIdObject = (value: string, helper: CustomHelpers): unknown =>
    Types.ObjectId.isValid(value) ? value : helper.message({ custom: "Invalid objectId" });

/**
 * Validates body + params + query against a Joi schema.
 *
 * Two properties worth stating, because both were previously implicit:
 *
 * 1. **Unknown keys are rejected**, not ignored. Joi defaults to
 *    `allowUnknown: false`, which is what stops a client from posting
 *    `{ ..., role: "admin" }` at an endpoint that forwards the body into an
 *    update. That protection only holds while every schema lists its fields.
 *
 * 2. **The sanitised value is applied back.** The previous version validated a
 *    copy and used only `error`, so every `.trim()`, `.lowercase()`,
 *    `.uppercase()` and numeric coercion in every schema was computed and then
 *    discarded — services received the raw strings the client sent. Writing the
 *    result back is what makes those declarations mean anything.
 *
 * The error message format is unchanged, so existing clients keep parsing it.
 */
export const isValid = (schema: ObjectSchema): RequestHandler => {
    return (req, res, next) => {
        const payload = { ...req.body, ...req.params, ...req.query };
        const { error, value } = schema.validate(payload, { abortEarly: false });

        if (error) {
            const messages = error.details.map((detail) => detail.message);
            return next(new AppError(`message : ${messages}`, 400));
        }

        // Only body keys are written back. `req.params` and `req.query` are
        // getter-backed in Express 5 and assigning to them throws.
        if (req.body && typeof req.body === "object") {
            Object.keys(req.body as Record<string, unknown>).forEach((key) => {
                if (key in value) (req.body as Record<string, unknown>)[key] = value[key];
            });
        }

        return next();
    };
};
