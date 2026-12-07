import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";
import { REVIEW_RATING } from "./review.model.js";

const ratingField = Joi.number()
    .integer()
    .min(REVIEW_RATING.MIN)
    .max(REVIEW_RATING.MAX)
    .messages({
        "number.base": "Rating must be a number",
        "number.min": `Rating must be at least ${REVIEW_RATING.MIN}`,
        "number.max": `Rating cannot exceed ${REVIEW_RATING.MAX}`,
    });

const commentField = Joi.string().trim().max(500).allow("");

export const createReviewSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
    rating: ratingField.required(),
    comment: commentField,
    /** present when the router is mounted under /category/:categoryId/product */
    categoryId: Joi.string().custom(isValidIdObject),
}).required();

export const updateReviewSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
    reviewId: Joi.string().custom(isValidIdObject).required(),
    rating: ratingField,
    comment: commentField,
    categoryId: Joi.string().custom(isValidIdObject),
})
    .or("rating", "comment")
    .required();

export const deleteReviewSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
    reviewId: Joi.string().custom(isValidIdObject).required(),
    categoryId: Joi.string().custom(isValidIdObject),
}).required();

export const listReviewsSchema = Joi.object({
    productId: Joi.string().custom(isValidIdObject).required(),
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    categoryId: Joi.string().custom(isValidIdObject),
}).required();
