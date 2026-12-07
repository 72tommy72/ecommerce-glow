import type { Request } from "express";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { PageMeta } from "../../shared/types.js";
import { auditRepository } from "./audit.repository.js";
import type { AuditLogDocument } from "./audit.model.js";
import { logger } from "../../shared/logger.js";

export interface RecordInput {
    action: string;
    resourceType: string;
    resourceId?: string;
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    reason?: string;
    req?: Request;
}

/** Fields that must never reach the log, whatever object is handed in. */
const REDACTED = new Set([
    "password",
    "confirmPassword",
    "oldPassword",
    "newPassword",
    "passwordHash",
    "token",
    "refreshToken",
    "activationCode",
    "forgetCode",
    "secret",
]);

/**
 * Allowlist-shaped redaction: unknown keys are kept, known-sensitive ones are
 * replaced. A denylist misses the field added next month, so anything that
 * *looks* like a credential is matched by name fragment too.
 */
const scrub = (value?: Record<string, unknown>): Record<string, unknown> | undefined => {
    if (!value) return undefined;

    return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => {
            const lower = key.toLowerCase();
            const sensitive =
                REDACTED.has(key) ||
                lower.includes("password") ||
                lower.includes("token") ||
                lower.includes("secret");

            return [key, sensitive ? "[redacted]" : entry];
        })
    );
};

/**
 * Writes one audit row. Deliberately swallows its own failures: an audit write
 * that throws would roll back the business action it was describing, which is
 * the wrong trade. Failures are logged loudly instead.
 */
const record = async ({
    action,
    resourceType,
    resourceId,
    before,
    after,
    reason,
    req,
}: RecordInput): Promise<void> => {
    try {
        await auditRepository.create({
            actorId: req?.user?._id,
            actorType: req?.user ? "user" : "system",
            actorRole: req?.user?.role,
            action,
            resourceType,
            resourceId: resourceId ? String(resourceId) : undefined,
            before: scrub(before),
            after: scrub(after),
            reason,
            ip: req?.ip,
            userAgent: req?.get?.("user-agent"),
            requestId: req?.requestId,
        } as never);
    } catch (error) {
        logger.error("audit write failed", { reason: (error as Error).message, action, resourceType });
    }
};

export interface ListAuditResult {
    logs: AuditLogDocument[];
    meta: PageMeta;
}

const list = async ({
    page,
    limit,
    action,
    resourceType,
    actorId,
}: {
    page?: unknown;
    limit?: unknown;
    action?: string;
    resourceType?: string;
    actorId?: string;
} = {}): Promise<ListAuditResult> => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, 25);

    const filter: Record<string, unknown> = {};
    if (action) filter.action = action;
    if (resourceType) filter.resourceType = resourceType;
    if (actorId) filter.actorId = actorId;

    const [logs, total] = await Promise.all([
        auditRepository.findPage({ filter, skip: (currentPage - 1) * pageSize, limit: pageSize }),
        auditRepository.countDocuments(filter),
    ]);

    return { logs: logs as AuditLogDocument[], meta: buildPageMeta(currentPage, pageSize, total) };
};

export const auditService = { record, list };
