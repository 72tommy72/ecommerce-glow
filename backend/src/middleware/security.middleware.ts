import { randomUUID } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { env } from "../config/env.js";
import { AppError } from "../shared/appError.js";
import { requestContext } from "../shared/logger.js";

/** Baseline security headers (a dependency-free subset of helmet). */
/**
 * Tags every request so a log line, an error and an audit row can be joined.
 * Honours an id from the proxy when there is one.
 */
export const requestId: RequestHandler = (req, res, next) => {
    const incoming = req.get("x-request-id");
    const id = incoming && incoming.length <= 64 ? incoming : randomUUID();

    /**
     * The correlation id spans a whole client action: a browser that issues
     * three calls for one checkout can send the same value on all three, and
     * the logs join up. Absent one, it defaults to the request id so every
     * line still has both fields.
     */
    const incomingCorrelation = req.get("x-correlation-id");
    const correlationId =
        incomingCorrelation && incomingCorrelation.length <= 64 ? incomingCorrelation : id;

    req.requestId = id;
    req.correlationId = correlationId;
    res.setHeader("X-Request-Id", id);
    res.setHeader("X-Correlation-Id", correlationId);

    // Everything downstream runs inside this store, so a service five layers
    // deep can log with the ids attached without them being passed along.
    return requestContext.run(
        {
            requestId: id,
            correlationId,
            method: req.method,
            path: req.originalUrl,
        },
        () => next()
    );
};

export const securityHeaders: RequestHandler = (req, res, next) => {
    /**
     * A JSON API renders nothing, so the strictest possible policy is also the
     * correct one: it neutralises any response that a browser is tricked into
     * treating as a document. Swagger UI needs its own, looser policy, so the
     * docs route is exempted.
     */
    if (!req.path.startsWith("/swagger-docs")) {
        res.setHeader(
            "Content-Security-Policy",
            "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
        );
    }

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Permitted-Cross-Domain-Policies", "none");

    if (env.isProduction) {
        res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    }

    next();
};

interface RateLimiterOptions {
    windowMs?: number;
    max?: number;
    message?: string;
    /**
     * Derives the bucket key. Defaults to the caller's IP.
     * Credential endpoints should key on IP *and* the identifier being tried:
     * limiting one without the other leaves half the attack open.
     */
    keyBy?: (req: Request) => string;
}

interface RateLimitEntry {
    count: number;
    resetAt: number;
}

/**
 * Small in-memory rate limiter for sensitive endpoints (login, register…).
 *
 * NOTE: the counters live in the process memory, so on serverless or a
 * multi-instance deployment each instance counts separately. Move to Redis
 * when you scale horizontally.
 */
export const rateLimiter = ({
    windowMs = 60_000,
    max = 20,
    message,
    keyBy,
}: RateLimiterOptions = {}): RequestHandler => {
    const hits = new Map<string, RateLimitEntry>();

    const prune = (now: number): void => {
        for (const [key, entry] of hits) {
            if (entry.resetAt <= now) hits.delete(key);
        }
    };

    // Pruning only on the request path meant a steady scan could hold the map
    // near its threshold and pay the sweep on every single request.
    const sweeper = setInterval(() => prune(Date.now()), Math.max(windowMs, 60_000));
    sweeper.unref();

    return (req, res, next) => {
        const now = Date.now();
        if (hits.size > 5000) prune(now);

        const ip = req.ip ?? req.socket?.remoteAddress ?? "unknown";
        const key = keyBy ? keyBy(req) : ip;
        const entry = hits.get(key);

        if (!entry || entry.resetAt <= now) {
            hits.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }

        entry.count += 1;

        if (entry.count > max) {
            const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
            res.setHeader("Retry-After", String(retryAfter));
            return next(new AppError(message ?? "too many requests, please try again later", 429));
        }

        return next();
    };
};
