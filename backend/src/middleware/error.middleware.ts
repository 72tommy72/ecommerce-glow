import type { ErrorRequestHandler, RequestHandler } from "express";
import { env } from "../config/env.js";

interface HttpError extends Error {
    statusCode?: number;
    cause?: unknown;
    code?: number | string;
    keyValue?: Record<string, unknown>;
    errors?: Record<string, { message?: string; path?: string }>;
}

/** Catch-all for unmatched routes. */
export const notFoundHandler: RequestHandler = (req, res, next) => {
    const error: HttpError = new Error(`Cannot ${req.method} ${req.originalUrl}`);
    error.cause = 404;
    error.statusCode = 404;
    next(error);
};

/** Maps well known mongoose / jwt failures to meaningful http codes. */
const resolveStatusCode = (error: HttpError): number => {
    if (error.statusCode) return error.statusCode;
    if (typeof error.cause === "number") return error.cause;
    if (error.name === "ValidationError") return 400;
    if (error.name === "CastError") return 400;
    if (error.code === 11000) return 409;
    if (error.name === "MulterError") return 400;
    if (error.name === "JsonWebTokenError") return 401;
    if (error.name === "TokenExpiredError") return 401;
    return 500;
};

/**
 * Rewrites driver-level messages before they reach a client.
 *
 * A duplicate-key error carries the index name and the offending value, and a
 * mongoose CastError carries the model and the raw input. Both are useful in a
 * log and neither belongs in a response.
 */
const clientMessage = (error: HttpError, statusCode: number): string => {
    if (error.code === 11000) {
        const field = Object.keys(error.keyValue ?? {})[0];
        return field ? `that ${field} is already taken` : "that value is already taken";
    }

    if (error.name === "CastError") return "one of the supplied ids is not valid";

    if (error.name === "MulterError") {
        return error.code === "LIMIT_FILE_SIZE"
            ? "that file is too large"
            : "the upload was rejected";
    }

    if (error.name === "ValidationError" && error.errors) {
        const first = Object.values(error.errors)[0];
        return first?.message ?? "validation failed";
    }

    // 5xx messages come from somewhere inside the system and may name a host,
    // a query or a driver internal. Clients get a stable sentence instead.
    if (statusCode >= 500 && env.isProduction) {
        return "something went wrong on our side";
    }

    return error.message;
};

export const globalErrorHandler: ErrorRequestHandler = (error: HttpError, req, res, _next) => {
    const statusCode = resolveStatusCode(error);

    if (statusCode >= 500) {
        console.error(
            JSON.stringify({
                level: "error",
                requestId: req.requestId,
                method: req.method,
                path: req.originalUrl,
                statusCode,
                message: error.message,
                stack: error.stack,
            })
        );
    } else if (statusCode === 401 || statusCode === 403) {
        // Authorisation failures are the ones worth watching in aggregate.
        console.warn(
            JSON.stringify({
                level: "warn",
                requestId: req.requestId,
                method: req.method,
                path: req.originalUrl,
                statusCode,
                userId: req.user?._id ? String(req.user._id) : undefined,
            })
        );
    }

    res.status(statusCode).json({
        success: false,
        message: clientMessage(error, statusCode),
        // Lets a user quote one string that finds the exact log line.
        requestId: req.requestId,
        ...(env.isProduction ? {} : { stack: error.stack }),
    });
};
