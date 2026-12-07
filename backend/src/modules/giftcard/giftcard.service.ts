import { createHash, randomBytes } from "node:crypto";
import { AppError } from "../../shared/appError.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta } from "../../shared/types.js";
import { walletService } from "../wallet/wallet.service.js";
import { WALLET_REASONS } from "../wallet/wallet.model.js";
import { giftCardRepository, giftCardTransactionRepository } from "./giftcard.repository.js";
import type { GiftCardDocument } from "./giftcard.model.js";

const hash = (code: string): string =>
    createHash("sha256").update(code.trim().toUpperCase()).digest("hex");

/** Ambiguous characters are excluded: nobody wants to read a 0 as an O aloud. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const generateCode = (): string => {
    const bytes = randomBytes(16);
    const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]);
    const raw = chars.join("").slice(0, 16);

    return raw.match(/.{1,4}/g)!.join("-");
};

/**
 * Issues a card and returns the plaintext code **once**.
 *
 * The caller must hand it to the recipient there and then; it cannot be
 * recovered afterwards, which is the point.
 */
const issue = async ({
    amount,
    currency = "EGP",
    issuedTo,
    issuedBy,
    expiresAt,
}: {
    amount: number;
    currency?: string;
    issuedTo?: ObjectIdLike;
    issuedBy: ObjectIdLike;
    expiresAt?: Date;
}): Promise<{ card: GiftCardDocument; code: string }> => {
    if (amount <= 0) throw AppError.badRequest("amount must be positive");

    const code = generateCode();

    const card = (await giftCardRepository.create({
        codeHash: hash(code),
        last4: code.slice(-4),
        initialAmount: amount,
        currency,
        issuedTo,
        issuedBy,
        expiresAt,
    } as never)) as GiftCardDocument;

    // The opening balance is a ledger row like any other.
    await giftCardTransactionRepository.create({
        giftCard: card._id,
        amount,
        user: issuedTo,
    } as never);

    return { card, code };
};

const balanceOf = (giftCardId: ObjectIdLike) =>
    giftCardTransactionRepository.balanceFor(String(giftCardId));

/** Looks a card up by its code without ever storing the plaintext. */
const check = async (code: string): Promise<{ last4: string; balance: number; currency: string }> => {
    const card = await giftCardRepository.findByHash(hash(code));
    if (!card || !card.isActive) throw AppError.notFound("gift card not found");

    if (card.expiresAt && card.expiresAt.getTime() < Date.now()) {
        throw AppError.badRequest("this gift card has expired");
    }

    return {
        last4: card.last4,
        balance: await balanceOf(card._id),
        currency: card.currency,
    };
};

/**
 * Moves the remaining balance onto the customer's wallet.
 *
 * Redeeming into the wallet rather than against one order means a partial
 * balance is not lost, and the wallet already handles spending.
 */
const redeem = async ({
    code,
    userId,
}: {
    code: string;
    userId: ObjectIdLike;
}): Promise<{ amount: number; walletBalance: number }> => {
    const card = await giftCardRepository.findByHash(hash(code));
    if (!card || !card.isActive) throw AppError.notFound("gift card not found");

    if (card.expiresAt && card.expiresAt.getTime() < Date.now()) {
        throw AppError.badRequest("this gift card has expired");
    }

    const balance = await balanceOf(card._id);
    if (balance <= 0) throw AppError.badRequest("this gift card has no balance left");

    await giftCardTransactionRepository.create({
        giftCard: card._id,
        amount: -balance,
        user: userId,
    } as never);

    await walletService.credit({
        userId,
        amount: balance,
        reason: WALLET_REASONS.GIFT_CARD,
        reference: `giftcard:${card._id}`,
        note: `Gift card ending ${card.last4}`,
    });

    card.isActive = false;
    await card.save();

    return { amount: balance, walletBalance: await walletService.balance(userId) };
};

const list = async ({
    page,
    limit,
}: { page?: unknown; limit?: unknown } = {}): Promise<{
    cards: Array<Record<string, unknown>>;
    meta: PageMeta;
}> => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, 25);

    const [cards, total] = await Promise.all([
        giftCardRepository.findPage({ skip: (currentPage - 1) * pageSize, limit: pageSize }),
        giftCardRepository.countDocuments(),
    ]);

    const withBalances = await Promise.all(
        cards.map(async (card) => ({
            _id: card._id,
            last4: card.last4,
            initialAmount: card.initialAmount,
            balance: await balanceOf(card._id),
            currency: card.currency,
            issuedTo: card.issuedTo,
            expiresAt: card.expiresAt,
            isActive: card.isActive,
            createdAt: card.createdAt,
        }))
    );

    return { cards: withBalances, meta: buildPageMeta(currentPage, pageSize, total) };
};

const deactivate = async (giftCardId: ObjectIdLike): Promise<void> => {
    const card = await giftCardRepository.findByIdAndUpdate(giftCardId, { isActive: false });
    if (!card) throw AppError.notFound("gift card not found");
};

export const giftCardService = { issue, check, redeem, list, deactivate, balanceOf };
