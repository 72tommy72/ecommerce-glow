import Joi from "joi";
import { isValidIdObject } from "../../middleware/validation.middleware.js";
import { POST_STATUS } from "./post.model.js";

export const createPostSchema = Joi.object({
    title: Joi.string().min(3).max(120).required().trim(),
    excerpt: Joi.string().max(300).trim(),
    content: Joi.string().min(20).required(),
    status: Joi.string().valid(...Object.values(POST_STATUS)),
}).required();

export const updatePostSchema = Joi.object({
    postId: Joi.string().custom(isValidIdObject).required(),
    title: Joi.string().min(3).max(120).trim(),
    excerpt: Joi.string().max(300).trim(),
    content: Joi.string().min(20),
    status: Joi.string().valid(...Object.values(POST_STATUS)),
}).required();

export const deletePostSchema = Joi.object({
    postId: Joi.string().custom(isValidIdObject).required(),
}).required();

export const listPostsSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
}).required();

export const postBySlugSchema = Joi.object({
    slug: Joi.string().required(),
}).required();
