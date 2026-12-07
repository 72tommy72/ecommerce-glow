import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireUser } from "../../shared/requireUser.js";
import { auditService } from "../audit/audit.service.js";
import { loyaltyService } from "./loyalty.service.js";

export const myPoints = asyncHandler(async (req, res) => {
    const { transactions, balance, meta } = await loyaltyService.history(requireUser(req)._id, {
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: transactions, balance, meta });
});

export const userPoints = asyncHandler(async (req, res) => {
    const { transactions, balance, meta } = await loyaltyService.history(req.params.userId, {
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: transactions, balance, meta });
});

export const adjustPoints = asyncHandler(async (req, res) => {
    const transaction = await loyaltyService.adjust({
        userId: req.body.userId,
        points: req.body.points,
        note: req.body.note,
        actorId: requireUser(req)._id,
    });

    await auditService.record({
        action: "loyalty.adjusted",
        resourceType: "user",
        resourceId: req.body.userId,
        after: { points: transaction.points },
        reason: req.body.note,
        req,
    });

    return res.status(201).json({ success: true, data: transaction });
});
