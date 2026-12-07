import express, { type Express, type RequestHandler } from "express";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import swaggerDocument from "../docs/index.js";
import { env } from "./config/env.js";
import { registerRoutes } from "./routes/index.js";
import { corsMiddleware } from "./middleware/cors.middleware.js";
import { requestId, securityHeaders } from "./middleware/security.middleware.js";
import { globalErrorHandler, notFoundHandler } from "./middleware/error.middleware.js";

/** Stripe needs the raw body, so the webhook route skips the json parser. */
const RAW_BODY_ROUTES = ["/order/webhook"];

const jsonBodyParser = (): RequestHandler => {
    const parser = express.json();

    return (req, res, next) => {
        if (RAW_BODY_ROUTES.includes(req.originalUrl)) return next();
        return parser(req, res, next);
    };
};

/**
 * Builds a fully configured express application.
 * Both the standalone server and the serverless entry point use it,
 * so the middleware order can never drift between environments.
 */
export const createApp = (): Express => {
    const app = express();

    app.disable("x-powered-by");
    app.use(requestId);
    app.use(securityHeaders);
    app.use(morgan(env.nodeEnv === "dev" ? "dev" : "combined"));

    // must run before the routes so preflight requests never hit the 404 handler
    app.use(corsMiddleware);

    app.get("/", (req, res) => {
        res.json({ message: "✅ E-commerce API is working!" });
    });

    // stripe verifies the signature against the untouched payload
    app.use("/order/webhook", express.raw({ type: "*/*" }));
    app.use(jsonBodyParser());

    registerRoutes(app);

    app.use("/swagger-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

    app.use("/*", notFoundHandler);
    app.use(globalErrorHandler);

    return app;
};
