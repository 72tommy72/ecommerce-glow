import dotenv from "dotenv";

dotenv.config();

/**
 * Centralised, read-only access to environment variables.
 * Keeping every `process.env` lookup in one place makes the runtime
 * configuration explicit and easy to validate / document.
 */
const toNumber = (value: string | undefined, fallback: number): number => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const toList = (value: string | undefined, fallback: string[]): string[] => {
    if (!value) return fallback;
    return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
};

/** Where the React app lives — used for CORS and redirects. */
const FRONTEND_URL = process.env.FRONTEND_URL ?? "http://localhost:5173";

export const env = Object.freeze({
    nodeEnv: process.env.NODE_ENV ?? "development",
    isProduction: process.env.NODE_ENV === "production",
    port: toNumber(process.env.PORT, 3000),

    /** Public base url of this API, used to build e-mail links. */
    baseUrl: process.env.APP_BASE_URL ?? "http://localhost:3000",
    frontendUrl: FRONTEND_URL,
    /** When set, /auth/confirmEmail redirects here instead of returning JSON. */
    confirmEmailRedirectUrl: process.env.CONFIRM_EMAIL_REDIRECT_URL ?? null,

    database: {
        uri: process.env.CONNECTED_WITH_DB ?? "",
    },

    cors: {
        allowedOrigins: toList(process.env.ALLOWED_ORIGINS, ["*"]),
        allowedHeaders: toList(process.env.ALLOWED_HEADERS, [
            "Content-Type",
            "Authorization",
            "token",
        ]),
    },

    security: {
        jwtSecret: process.env.SECRET_KEY ?? "",
        jwtExpiresIn: process.env.TOKEN_EXPIRES_IN ?? "1d",
        bearerPrefix: process.env.BEARER_TOKEN ?? "",
        saltRounds: toNumber(process.env.SALT_ROUNDS, 8),
    },

    cloudinary: {
        cloudName: process.env.CLOUD_NAME,
        apiKey: process.env.API_KEY,
        apiSecret: process.env.API_SECRET,
        rootFolder: process.env.FOLDER_CLOUD_NAME,
    },

    mail: {
        user: process.env.EMAIL,
        password: process.env.PASS,
    },

    stripe: {
        secretKey: process.env.STRIPE_KEY ?? "",
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
        successUrl: process.env.STRIPE_SUCCESS_URL ?? `${FRONTEND_URL}/order/success`,
        cancelUrl: process.env.STRIPE_CANCEL_URL ?? `${FRONTEND_URL}/order/cancel`,
    },

    oauth: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        },
        facebook: {
            clientId: process.env.FACEBOOK_APP_ID,
            clientSecret: process.env.FACEBOOK_APP_SECRET,
        },
        twitter: {
            consumerKey: process.env.TWITTER_CONSUMER_KEY,
            consumerSecret: process.env.TWITTER_CONSUMER_SECRET,
        },
        successRedirectUrl: process.env.OAUTH_SUCCESS_REDIRECT ?? null,
    },

    pagination: {
        productsPerPage: toNumber(process.env.PRODUCTS_PAGE_SIZE, 12),
        reviewsPerPage: toNumber(process.env.REVIEWS_PAGE_SIZE, 10),
        maxPageSize: toNumber(process.env.MAX_PAGE_SIZE, 100),
    },
});

/** Warns about missing critical variables instead of crashing. */
const WEAK_SECRETS = new Set([
    "secret",
    "changeme",
    "your_jwt_secret",
    "your_secret_key",
    "keyboard cat",
]);

/**
 * Validates configuration at boot.
 *
 * Development warns and continues, because a half-configured local install is
 * useful. Production refuses to start: a server that boots without a database
 * url and fails on the first request is worse than one that never accepts
 * traffic, because the load balancer will happily route to it.
 */
export const assertRequiredEnv = (): string[] => {
    const required: Record<string, string> = {
        CONNECTED_WITH_DB: env.database.uri,
        SECRET_KEY: env.security.jwtSecret,
    };

    const productionRequired: Record<string, string | undefined> = {
        CLOUD_NAME: process.env.CLOUD_NAME,
        API_KEY: process.env.API_KEY,
        API_SECRET: process.env.API_SECRET,
        FRONTEND_URL: process.env.FRONTEND_URL,
    };

    const missing = Object.entries(required)
        .filter(([, value]) => !value)
        .map(([key]) => key);

    const problems: string[] = missing.map((key) => `${key} is not set`);

    if (env.isProduction) {
        Object.entries(productionRequired)
            .filter(([, value]) => !value)
            .forEach(([key]) => problems.push(`${key} is required in production`));

        const secret = env.security.jwtSecret ?? "";
        if (secret.length < 32) {
            problems.push("SECRET_KEY must be at least 32 characters in production");
        }
        if (WEAK_SECRETS.has(secret.toLowerCase())) {
            problems.push("SECRET_KEY is a placeholder value");
        }
        if (!process.env.ALLOWED_ORIGINS) {
            problems.push("ALLOWED_ORIGINS must be set explicitly in production");
        }
        if (env.cors.allowedOrigins.includes("*")) {
            problems.push("ALLOWED_ORIGINS may not contain * in production");
        }
        if (env.database.uri?.includes("localhost")) {
            problems.push("CONNECTED_WITH_DB points at localhost in production");
        }
        if (process.env.STRIPE_KEY?.startsWith("sk_test_")) {
            problems.push("STRIPE_KEY is a test key in production");
        }
    }

    if (problems.length && env.isProduction) {
        console.error("❌ Refusing to start:");
        problems.forEach((problem) => console.error(`   · ${problem}`));
        process.exit(1);
    }

    /**
     * Without a database url there is nothing useful to boot into: mongoose
     * rejects the empty string a moment later with "Invalid scheme", which
     * names neither the variable nor the fix. Failing here instead keeps the
     * message actionable.
     */
    if (!env.database.uri) {
        console.error("❌ CONNECTED_WITH_DB is not set, so there is no database to connect to.");
        console.error("   Copy the template and fill it in:");
        console.error("     cp .env.example .env          (Windows: copy .env.example .env)");
        console.error("   Then set at least CONNECTED_WITH_DB and SECRET_KEY.");
        process.exit(1);
    }

    if (problems.length) {
        console.warn("⚠️  Configuration warnings:");
        problems.forEach((problem) => console.warn(`   · ${problem}`));
    }

    return missing;
};
