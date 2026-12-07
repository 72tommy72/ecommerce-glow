import { AppError } from "../../shared/appError.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta } from "../../shared/types.js";
import { settingsService } from "../settings/settings.service.js";
import { notificationService } from "../notification/notification.service.js";
import { loyaltyRepository } from "./loyalty.repository.js";
import { LOYALTY_REASONS, type LoyaltyTransactionDocument } from "./loyalty.model.js";

const balance = (userId: ObjectIdLike) => loyaltyRepository.balanceFor(String(userId));

/**
 * Points accrue on delivery, not on payment.
 *
 * Awarding at payment means a customer can earn, spend, and then return the
 * order — leaving a negative balance that has to be chased.
 */
const accrueForOrder = async ({
    userId,
    orderId,
    orderTotal,
}: {
    userId: ObjectIdLike;
    orderId: ObjectIdLike;
    orderTotal: number;
}): Promise<number> => {
    const enabled = await settingsService.get<boolean>("loyalty.enabled");
    if (!enabled) return 0;

    const perUnit = await settingsService.get<number>("loyalty.pointsPerCurrencyUnit");
    const points = Math.floor(orderTotal * perUnit);
    if (points <= 0) return 0;

    try {
        await loyaltyRepository.create({
            user: userId,
            points,
            reason: LOYALTY_REASONS.ORDER_EARNED,
            orderId,
        } as never);
    } catch (error) {
        // The unique index refused a second accrual for this order, which is
        // exactly what it is for. Nothing to repair.
        if ((error as { code?: number }).code === 11000) return 0;
        throw error;
    }

    await notificationService.dispatch({
        template: "loyalty.earned",
        userId,
        data: { points, orderNumber: String(orderId).slice(-8).toUpperCase() },
    });

    return points;
};

/** Reverses an accrual when the order that earned it is refunded. */
const reverseForOrder = async ({
    userId,
    orderId,
}: {
    userId: ObjectIdLike;
    orderId: ObjectIdLike;
}): Promise<void> => {
    const earned = await loyaltyRepository.findOne({
        orderId,
        reason: LOYALTY_REASONS.ORDER_EARNED,
    });
    if (!earned) return;

    await loyaltyRepository.create({
        user: userId,
        points: -earned.points,
        reason: LOYALTY_REASONS.ORDER_REVERSED,
        orderId,
        note: "order refunded",
    } as never);
};

const redeem = async ({
    userId,
    points,
    orderId,
}: {
    userId: ObjectIdLike;
    points: number;
    orderId?: ObjectIdLike;
}): Promise<{ points: number; valueCents: number }> => {
    if (points <= 0) throw AppError.badRequest("points must be positive");

    const current = await balance(userId);
    if (points > current) throw AppError.badRequest("not enough points");

    const pointValue = await settingsService.get<number>("loyalty.pointValueCents");

    await loyaltyRepository.create({
        user: userId,
        points: -points,
        reason: LOYALTY_REASONS.REDEEMED,
        orderId,
    } as never);

    return { points, valueCents: points * pointValue };
};

const adjust = async ({
    userId,
    points,
    note,
    actorId,
}: {
    userId: ObjectIdLike;
    points: number;
    note?: string;
    actorId: ObjectIdLike;
}): Promise<LoyaltyTransactionDocument> => {
    if (points === 0) throw AppError.badRequest("an adjustment of zero does nothing");

    const current = await balance(userId);
    if (current + points < 0) throw AppError.badRequest("that would leave a negative balance");

    return loyaltyRepository.create({
        user: userId,
        points,
        reason: LOYALTY_REASONS.MANUAL_ADJUSTMENT,
        note,
        actorId,
    } as never) as Promise<LoyaltyTransactionDocument>;
};

const history = async (
    userId: ObjectIdLike,
    { page, limit }: { page?: unknown; limit?: unknown } = {}
): Promise<{ transactions: LoyaltyTransactionDocument[]; balance: number; meta: PageMeta }> => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, 20);

    const [transactions, total, currentBalance] = await Promise.all([
        loyaltyRepository.findForUser(String(userId), {
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }),
        loyaltyRepository.countDocuments({ user: userId }),
        balance(userId),
    ]);

    return {
        transactions: transactions as LoyaltyTransactionDocument[],
        balance: currentBalance,
        meta: buildPageMeta(currentPage, pageSize, total),
    };
};

export const loyaltyService = { balance, accrueForOrder, reverseForOrder, redeem, adjust, history };
