import type { RequestHandler } from "express";
import { env } from "../config/env.js";

const ALLOWED_METHODS = "GET,POST,PATCH,PUT,DELETE,OPTIONS";
const PREFLIGHT_MAX_AGE = "86400";

const isWildcard = (): boolean => env.cors.allowedOrigins.includes("*");

const isOriginAllowed = (origin?: string): boolean =>
    Boolean(origin) && env.cors.allowedOrigins.includes(origin as string);

/**
 * Minimal CORS implementation — no extra dependency required.
 * Configure with ALLOWED_ORIGINS (comma separated) and ALLOWED_HEADERS.
 */
export const corsMiddleware: RequestHandler = (req, res, next) => {
    const { origin } = req.headers;

    /**
     * Credentials are only offered to an origin that was named explicitly.
     *
     * Previously a wildcard configuration echoed whatever origin called, *with*
     * `Allow-Credentials: true`. That is the reflection hole the spec forbids
     * `*` with credentials to prevent: any site could then make authenticated
     * cross-origin requests on behalf of a signed-in visitor. With a wildcard
     * the API now answers `*` and withholds credentials, which is the only
     * combination the browser treats as safe.
     */
    if (isOriginAllowed(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin as string);
        res.setHeader("Access-Control-Allow-Credentials", "true");
    } else if (isWildcard()) {
        res.setHeader("Access-Control-Allow-Origin", "*");
    }

    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", ALLOWED_METHODS);
    res.setHeader("Access-Control-Allow-Headers", env.cors.allowedHeaders.join(", "));
    res.setHeader("Access-Control-Expose-Headers", "Content-Disposition");
    res.setHeader("Access-Control-Max-Age", PREFLIGHT_MAX_AGE);

    // answer the preflight before it reaches the 404 handler
    if (req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
    }

    next();
};
