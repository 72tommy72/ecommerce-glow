import type { Request } from "express";
import { AppError } from "./appError.js";
import type { UserDocument } from "../modules/user/user.model.js";

/**
 * Narrows `req.user` for handlers that run behind `isAuthenticated`.
 * Throwing here means a routing mistake surfaces as a 401 instead of a crash.
 */
export const requireUser = (req: Request): UserDocument => {
    if (!req.user) throw AppError.unauthorized("valid token is required");
    return req.user;
};
