import { logger } from "../../shared/logger.js";
import { AppError } from "../../shared/appError.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta } from "../../shared/types.js";
import { sendEmail } from "../../shared/services/email.service.js";
import { notificationRepository } from "./notification.repository.js";
import {
    NOTIFICATION_CHANNELS,
    NOTIFICATION_KINDS,
    type NotificationDocument,
    type NotificationKind,
} from "./notification.model.js";

export interface TemplateDefinition {
    kind: NotificationKind;
    channels: Array<"email" | "in_app">;
    subject: (data: Record<string, unknown>) => string;
    body: (data: Record<string, unknown>) => string;
    /** No more than this many of the template per recipient per hour. */
    hourlyCap?: number;
}

const shell = (heading: string, lines: string[]): string => `
    <div style="font-family: system-ui, -apple-system, sans-serif; color: #111111; line-height: 1.6; max-width: 560px;">
        <h2 style="font-weight: 600; letter-spacing: -0.02em; margin-bottom: 16px;">${heading}</h2>
        ${lines.map((line) => `<p style="margin: 0 0 12px;">${line}</p>`).join("")}
        <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;" />
        <p style="font-size: 12px; color: #747878;">STUDIO</p>
    </div>
`;

/**
 * The catalogue of everything the system may send.
 *
 * Keeping it in one place is the point of the module: without it, "what do we
 * send after delivery" can only be answered by grepping twelve services.
 */
export const TEMPLATES: Record<string, TemplateDefinition> = {
    "order.placed": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: (data) => `Order ${data.orderNumber} received`,
        body: (data) =>
            shell("Thank you for your order", [
                `We have your order <strong>${data.orderNumber}</strong> and will email again when it ships.`,
                `Total: ${data.total}`,
            ]),
    },
    "order.paid": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: (data) => `Payment received for ${data.orderNumber}`,
        body: (data) =>
            shell("Payment confirmed", [
                `We have received payment for order <strong>${data.orderNumber}</strong>.`,
            ]),
    },
    "order.shipped": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: (data) => `Order ${data.orderNumber} is on its way`,
        body: (data) =>
            shell("Your order has shipped", [
                `Order <strong>${data.orderNumber}</strong> left our warehouse today.`,
            ]),
    },
    "order.delivered": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: (data) => `Order ${data.orderNumber} delivered`,
        body: (data) =>
            shell("Delivered", [`Order <strong>${data.orderNumber}</strong> has been delivered.`]),
    },
    "order.canceled": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: (data) => `Order ${data.orderNumber} cancelled`,
        body: (data) =>
            shell("Order cancelled", [
                `Order <strong>${data.orderNumber}</strong> has been cancelled.`,
                data.reason ? `Reason: ${data.reason}` : "",
            ]),
    },
    "return.requested": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: () => "We received your return request",
        body: (data) =>
            shell("Return requested", [
                `Your request for order <strong>${data.orderNumber}</strong> is with our team.`,
            ]),
    },
    "return.approved": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: () => "Your return has been approved",
        body: (data) =>
            shell("Return approved", [
                `Send the items back and we will refund once they arrive and pass inspection.`,
                data.note ? `Note: ${data.note}` : "",
            ]),
    },
    "return.rejected": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: () => "About your return request",
        body: (data) =>
            shell("Return not approved", [
                `We could not approve this return.`,
                data.note ? `Reason: ${data.note}` : "",
            ]),
    },
    "return.refunded": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["email", "in_app"],
        subject: () => "Your refund is on its way",
        body: (data) =>
            shell("Refund issued", [
                `We have refunded ${data.amount} for order <strong>${data.orderNumber}</strong>.`,
                `It can take a few working days to appear on your statement.`,
            ]),
    },
    "stock.low": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["in_app"],
        subject: (data) => `${data.productName} is running low`,
        body: (data) => shell("Low stock", [`${data.productName}: ${data.remaining} units left.`]),
        hourlyCap: 1,
    },
    "loyalty.earned": {
        kind: NOTIFICATION_KINDS.TRANSACTIONAL,
        channels: ["in_app"],
        subject: (data) => `You earned ${data.points} points`,
        body: (data) => shell("Points added", [`Order ${data.orderNumber} earned ${data.points} points.`]),
    },
};

export interface DispatchInput {
    template: keyof typeof TEMPLATES | string;
    userId?: ObjectIdLike;
    email?: string;
    data?: Record<string, unknown>;
    /** Set false for a customer who has opted out of marketing. */
    marketingAllowed?: boolean;
}

/**
 * Sends one notification across every channel its template declares.
 *
 * Never throws. A failed notification must not roll back the order it was
 * announcing — the failure is recorded on the row and logged.
 */
const dispatch = async ({
    template,
    userId,
    email,
    data = {},
    marketingAllowed = true,
}: DispatchInput): Promise<void> => {
    const definition = TEMPLATES[template];
    if (!definition) {
        logger.warn("unknown notification template", { template });
        return;
    }

    // Transactional messages ignore marketing opt-out — a receipt is not
    // marketing, and suppressing it is a support problem and sometimes a legal
    // one. Marketing never ignores it.
    if (definition.kind === NOTIFICATION_KINDS.MARKETING && !marketingAllowed) {
        await notificationRepository.create({
            user: userId,
            email,
            template: String(template),
            kind: definition.kind,
            channel: NOTIFICATION_CHANNELS.EMAIL,
            status: "suppressed",
        } as never);
        return;
    }

    if (definition.hourlyCap) {
        const filter = userId ? { user: String(userId) } : { email: email ?? "" };
        const recent = await notificationRepository.countRecent(
            { ...filter, template: String(template) },
            60 * 60 * 1000
        );
        if (recent >= definition.hourlyCap) return;
    }

    const subject = definition.subject(data);
    const body = definition.body(data);

    for (const channel of definition.channels) {
        if (channel === "in_app" && !userId) continue;
        if (channel === "email" && !email) continue;

        const row = await notificationRepository.create({
            user: userId,
            email,
            template: String(template),
            kind: definition.kind,
            channel,
            subject,
            body,
            status: channel === "in_app" ? "sent" : "pending",
            metadata: data,
        } as never);

        if (channel !== "email") continue;

        try {
            const delivered = await sendEmail({ to: email as string, subject, html: body });
            row.status = delivered ? "sent" : "failed";
            if (!delivered) row.error = "provider did not accept the message";
            await row.save();
        } catch (error) {
            row.status = "failed";
            row.error = (error as Error).message;
            await row.save();
            logger.error("notification failed", { template: String(template), reason: (error as Error).message });
        }
    }
};

export interface FeedResult {
    notifications: NotificationDocument[];
    unread: number;
    meta: PageMeta;
}

const feed = async (
    userId: ObjectIdLike,
    { page, limit }: { page?: unknown; limit?: unknown } = {}
): Promise<FeedResult> => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, 20);

    const [notifications, total, unread] = await Promise.all([
        notificationRepository.findForUser(String(userId), {
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }),
        notificationRepository.countDocuments({ user: userId, channel: "in_app" }),
        notificationRepository.countUnread(String(userId)),
    ]);

    return {
        notifications: notifications as NotificationDocument[],
        unread,
        meta: buildPageMeta(currentPage, pageSize, total),
    };
};

const markRead = async (userId: ObjectIdLike, notificationId: ObjectIdLike): Promise<void> => {
    const notification = await notificationRepository.findById(notificationId);
    if (!notification) throw AppError.notFound("notification not found");

    if (String(notification.user) !== String(userId)) {
        throw AppError.forbidden("not authorized");
    }

    notification.readAt = new Date();
    await notification.save();
};

const markAllRead = (userId: ObjectIdLike) => notificationRepository.markAllRead(String(userId));

const history = async ({
    page,
    limit,
    template,
    status,
}: {
    page?: unknown;
    limit?: unknown;
    template?: string;
    status?: string;
} = {}) => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, 25);

    const filter: Record<string, unknown> = {};
    if (template) filter.template = template;
    if (status) filter.status = status;

    const [notifications, total] = await Promise.all([
        notificationRepository.find(filter, {
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
            sort: { createdAt: -1 },
            populate: [{ path: "user", select: "userName email" }],
        }),
        notificationRepository.countDocuments(filter),
    ]);

    return {
        notifications: notifications as NotificationDocument[],
        meta: buildPageMeta(currentPage, pageSize, total),
    };
};

export const notificationService = { dispatch, feed, markRead, markAllRead, history };
