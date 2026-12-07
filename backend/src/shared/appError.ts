/**
 * Application level error carrying an HTTP status code.
 *
 * `cause` mirrors `statusCode` for backward compatibility with the previous
 * code base, where errors were created as `new Error(msg, { cause: 404 })`.
 */
export class AppError extends Error {
    readonly statusCode: number;
    override readonly cause: number;
    readonly isOperational = true;

    constructor(message: string, statusCode = 500) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
        this.cause = statusCode;
        Error.captureStackTrace?.(this, this.constructor);
    }

    static badRequest(message: string): AppError {
        return new AppError(message, 400);
    }

    static unauthorized(message: string): AppError {
        return new AppError(message, 401);
    }

    static forbidden(message: string): AppError {
        return new AppError(message, 403);
    }

    static notFound(message: string): AppError {
        return new AppError(message, 404);
    }

    static conflict(message: string): AppError {
        return new AppError(message, 409);
    }

    static internal(message: string): AppError {
        return new AppError(message, 500);
    }
}
