import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireUser } from "../../shared/requireUser.js";
import { auditService } from "../audit/audit.service.js";
import { giftCardService } from "./giftcard.service.js";

export const issueGiftCard = asyncHandler(async (req, res) => {
    const { card, code } = await giftCardService.issue({
        amount: req.body.amount,
        currency: req.body.currency,
        issuedTo: req.body.issuedTo,
        issuedBy: requireUser(req)._id,
        expiresAt: req.body.expiresAt,
    });

    // The code is never logged, only its last four characters.
    await auditService.record({
        action: "giftcard.issued",
        resourceType: "giftCard",
        resourceId: String(card._id),
        after: { amount: card.initialAmount, last4: card.last4 },
        req,
    });

    return res.status(201).json({
        success: true,
        data: { id: card._id, last4: card.last4, amount: card.initialAmount },
        // Shown once. It cannot be recovered from the database.
        code,
        message: "Save this code now — it cannot be shown again.",
    });
});

export const checkGiftCard = asyncHandler(async (req, res) => {
    const card = await giftCardService.check(req.body.code);

    return res.status(200).json({ success: true, data: card });
});

export const redeemGiftCard = asyncHandler(async (req, res) => {
    const result = await giftCardService.redeem({
        code: req.body.code,
        userId: requireUser(req)._id,
    });

    return res.status(200).json({
        success: true,
        data: result,
        message: "Added to your wallet balance.",
    });
});

export const listGiftCards = asyncHandler(async (req, res) => {
    const { cards, meta } = await giftCardService.list({
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: cards, meta });
});

export const deactivateGiftCard = asyncHandler(async (req, res) => {
    await giftCardService.deactivate(req.params.giftCardId);

    await auditService.record({
        action: "giftcard.deactivated",
        resourceType: "giftCard",
        resourceId: req.params.giftCardId,
        req,
    });

    return res.status(200).json({ success: true, message: "gift card deactivated" });
});
