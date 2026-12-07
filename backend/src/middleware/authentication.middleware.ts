import type { Request } from "express";
import { asyncHandler } from "../shared/asyncHandler.js";
import { AppError } from "../shared/appError.js";
import { env } from "../config/env.js";
import { verifyToken } from "../shared/services/jwt.service.js";
import { tokenRepository } from "../modules/auth/token.repository.js";
import { userRepository } from "../modules/user/user.repository.js";

const STANDARD_PREFIX = "Bearer ";

/**
 * Reads the JWT from either header:
 *   token: <BEARER_TOKEN prefix><jwt>   (original format, still supported)
 *   Authorization: Bearer <jwt>         (standard format, easier from the browser)
 */
const extractToken = (req: Request): string | null => {
    const customHeader = req.headers.token;
    const { bearerPrefix } = env.security;

    if (typeof customHeader === "string" && customHeader.length > 0) {
        if (!bearerPrefix) return customHeader.trim();
        if (!customHeader.startsWith(bearerPrefix)) return null;
        return customHeader.slice(bearerPrefix.length).trim();
    }

    const authorizationHeader = req.headers.authorization;
    if (authorizationHeader?.startsWith(STANDARD_PREFIX)) {
        return authorizationHeader.slice(STANDARD_PREFIX.length).trim();
    }

    return null;
};

/**
 * Verifies the token, makes sure it is still active in the database
 * and attaches the matching user document to `req.user`.
 */
export const isAuthenticated = asyncHandler(async (req, res, next) => {
    const token = extractToken(req);
    if (!token) return next(new AppError("valid token is required", 401));

    const decoded = verifyToken(token);
    if (!decoded) return next(new AppError("invalid token", 401));

    const storedToken = await tokenRepository.findActiveToken(token);
    if (!storedToken) return next(new AppError("token expired", 401));

    const user = await userRepository.findByEmail(decoded.email);
    if (!user) return next(new AppError("User not found", 404));

    req.token = token;
    req.user = user;
    return next();
});
