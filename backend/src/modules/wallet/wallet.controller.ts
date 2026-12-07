import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireUser } from "../../shared/requireUser.js";
import { auditService } from "../audit/audit.service.js";
import { WALLET_REASONS } from "./wallet.model.js";
import { walletService } from "./wallet.service.js";

export const myWallet = asyncHandler(async (req, res) => {
    const { transactions, balance, meta } = await walletService.history(requireUser(req)._id, {
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: transactions, balance, meta });
});

export const userWallet = asyncHandler(async (req, res) => {
    const { transactions, balance, meta } = await walletService.history(req.params.userId, {
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: transactions, balance, meta });
});

export const adjustWallet = asyncHandler(async (req, res) => {
    const actorId = requireUser(req)._id;
    const isCredit = req.body.direction === "credit";

    const transaction = isCredit
        ? await walletService.credit({
              userId: req.body.userId,
              amount: req.body.amount,
              reason: WALLET_REASONS.MANUAL_CREDIT,
              note: req.body.note,
              actorId,
          })
        : await walletService.debit({
              userId: req.body.userId,
              amount: req.body.amount,
              reason: WALLET_REASONS.MANUAL_DEBIT,
              note: req.body.note,
              actorId,
          });

    // Real money on the balance sheet — this is never adjusted unrecorded.
    await auditService.record({
        action: isCredit ? "wallet.credited" : "wallet.debited",
        resourceType: "user",
        resourceId: req.body.userId,
        after: { amount: req.body.amount },
        reason: req.body.note,
        req,
    });

    return res.status(201).json({ success: true, data: transaction });
});
