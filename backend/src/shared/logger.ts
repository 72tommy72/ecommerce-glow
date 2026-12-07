import { AsyncLocalStorage } from "node:async_hooks";
import { env } from "../config/env.js";

export interface RequestContext {
    /** Unique to this request. */
    requestId: string;
    /** Shared across everything one client action caused, including jobs. */
    correlationId: string;
    userId?: string;
    method?: string;
    path?: string;
}

/**
 * Carries the request context down the call stack without threading it through
 * every signature. A service five layers deep can log with the request id
 * attached and nothing in between has to know.
 */
export const requestContext = new AsyncLocalStorage<RequestContext>();

export const currentContext = (): Partial<RequestContext> => requestContext.getStore() ?? {};

type Level = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const MIN_LEVEL: Level = env.isProduction ? "info" : "debug";

/** Field names whose values never belong in a log line. */
const SENSITIVE = /password|token|secret|authorization|cookie|code$|cvv|card/i;

const redact = (value: unknown, depth = 0): unknown => {
    if (depth > 4 || value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map((entry) => redact(entry, depth + 1));

    return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
            key,
            SENSITIVE.test(key) ? "[redacted]" : redact(entry, depth + 1),
        ])
    );
};

const emit = (level: Level, message: string, fields: Record<string, unknown> = {}): void => {
    if (LEVEL_ORDER[level] < LEVEL_ORDER[MIN_LEVEL]) return;

    const line = {
        level,
        time: new Date().toISOString(),
        message,
        ...currentContext(),
        ...(redact(fields) as Record<string, unknown>),
    };

    // One JSON object per line: greppable by a human, parseable by a collector.
    // Development gets something readable instead.
    if (env.isProduction) {
        (level === "error" ? console.error : console.log)(JSON.stringify(line));
        return;
    }

    const prefix = { debug: "·", info: "→", warn: "⚠️ ", error: "❌" }[level];
    const context = line.requestId ? ` [${String(line.requestId).slice(0, 8)}]` : "";
    (level === "error" ? console.error : console.log)(
        `${prefix}${context} ${message}`,
        Object.keys(fields).length ? redact(fields) : ""
    );
};

export const logger = {
    debug: (message: string, fields?: Record<string, unknown>) => emit("debug", message, fields),
    info: (message: string, fields?: Record<string, unknown>) => emit("info", message, fields),
    warn: (message: string, fields?: Record<string, unknown>) => emit("warn", message, fields),
    error: (message: string, fields?: Record<string, unknown>) => emit("error", message, fields),

    /** For background work, which has no request to inherit a context from. */
    withContext: <T>(context: RequestContext, work: () => T): T =>
        requestContext.run(context, work),
};
