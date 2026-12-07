import { AppError } from "../../shared/appError.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta } from "../../shared/types.js";
import { walletRepository } from "./wallet.repository.js";
import { WALLET_REASONS, type WalletReason, type WalletTransactionDocument } from "./wallet.model.js";

const balance = (userId: ObjectIdLike) => walletRepository.balanceFor(String(userId));

/**
 * Adds credit. `reference` makes the operation idempotent, so a retried refund
 * webhook credits once — enforced by a unique index rather than a lookup.
 */
const credit = async ({
    userId,
    amount,
    reason,
    reference,
    orderId,
    note,
    actorId,
}: {
    userId: ObjectIdLike;
    amount: number;
    reason: WalletReason;
    reference?: string;
    orderId?: ObjectIdLike;
    note?: string;
    actorId?: ObjectIdLike;
}): Promise<WalletTransactionDocument | null> => {
    if (amount <= 0) throw AppError.badRequest("a credit must be positive");

    try {
        return (await walletRepository.create({
            user: userId,
            amount,
            reason,
            reference,
            orderId,
            note,
            actorId,
        } as never)) as WalletTransactionDocument;
    } catch (error) {
        // Already credited under this reference. Not an error worth surfacing.
        if ((error as { code?: number }).code === 11000) return null;
        throw error;
    }
};

const debit = async ({
    userId,
    amount,
    reason,
    orderId,
    note,
    actorId,
}: {
    userId: ObjectIdLike;
    amount: number;
    reason: WalletReason;
    orderId?: ObjectIdLike;
    note?: string;
    actorId?: ObjectIdLike;
}): Promise<WalletTransactionDocument> => {
    if (amount <= 0) throw AppError.badRequest("a debit must be positive");

    const current = await balance(userId);
    if (amount > current) throw AppError.badRequest("insufficient wallet balance");

    return walletRepository.create({
        user: userId,
        amount: -amount,
        reason,
        orderId,
        note,
        actorId,
    } as never) as Promise<WalletTransactionDocument>;
};

/** Spends credit against an order. */
const spendOnOrder = ({
    userId,
    amount,
    orderId,
}: {
    userId: ObjectIdLike;
    amount: number;
    orderId: ObjectIdLike;
}) => debit({ userId, amount, reason: WALLET_REASONS.PURCHASE, orderId });

const history = async (
    userId: ObjectIdLike,
    { page, limit }: { page?: unknown; limit?: unknown } = {}
): Promise<{ transactions: WalletTransactionDocument[]; balance: number; meta: PageMeta }> => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, 20);

    const [transactions, total, currentBalance] = await Promise.all([
        walletRepository.findForUser(String(userId), {
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }),
        walletRepository.countDocuments({ user: userId }),
        balance(userId),
    ]);

    return {
        transactions: transactions as WalletTransactionDocument[],
        balance: currentBalance,
        meta: buildPageMeta(currentPage, pageSize, total),
    };
};

export const walletService = { balance, credit, debit, spendOnOrder, history };
