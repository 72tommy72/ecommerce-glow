import Joi from "joi";

export const dashboardStatsSchema = Joi.object({
    /** Size of the revenue chart window, in days. */
    days: Joi.number().integer().min(1).max(365),
}).required();

export const listReviewsSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(100),
    rating: Joi.number().integer().min(1).max(5),
}).required();

export const deleteReviewSchema = Joi.object({
    reviewId: Joi.string().required(),
}).required();
