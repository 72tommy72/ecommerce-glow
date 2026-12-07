import { env } from "../config/env.js";
import type { PageMeta } from "./types.js";

/** Clamps a client supplied page number to a sane value. */
export const resolvePage = (page: unknown): number => {
    const requested = Number(page);
    return !requested || Number.isNaN(requested) || requested < 1 ? 1 : Math.floor(requested);
};

/** Clamps a client supplied page size, falling back to the module default. */
export const resolvePageSize = (limit: unknown, fallback: number): number => {
    const requested = Number(limit);
    if (!requested || Number.isNaN(requested) || requested < 1) return fallback;
    return Math.min(Math.floor(requested), env.pagination.maxPageSize);
};

export const buildPageMeta = (page: number, pageSize: number, total: number): PageMeta => ({
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize) || 1,
});
