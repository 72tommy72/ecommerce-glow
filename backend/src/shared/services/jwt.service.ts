import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../appError.js";

export interface TokenPayload {
    id: string;
    email: string;
}

/**
 * Fails with a sentence that names the actual problem.
 *
 * Without this the caller gets jsonwebtoken's own "secretOrPrivateKey must have
 * a value" as a 500 — a library internal, surfaced to a client, that says
 * nothing about the missing configuration behind it.
 */
const requireSecret = (): string => {
    if (!env.security.jwtSecret) {
        throw AppError.internal("authentication is not configured: SECRET_KEY is missing");
    }
    return env.security.jwtSecret;
};

export const signToken = (payload: TokenPayload, options: SignOptions = {}): string =>
    jwt.sign(payload, requireSecret(), {
        expiresIn: env.security.jwtExpiresIn,
        ...options,
    } as SignOptions);

export const verifyToken = (token: string): TokenPayload =>
    jwt.verify(token, requireSecret()) as TokenPayload;
