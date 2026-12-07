import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireUser } from "../../shared/requireUser.js";
import { PERMISSIONS, roleHas } from "../../shared/permissions.js";
import { auditService } from "../audit/audit.service.js";
import { returnsService } from "./returns.service.js";

export const requestReturn = asyncHandler(async (req, res) => {
    const request = await returnsService.requestReturn({
        orderId: req.body.orderId,
        userId: requireUser(req)._id,
        items: req.body.items,
        comment: req.body.comment,
    });

    return res.status(201).json({ success: true, data: request });
});

export const listReturns = asyncHandler(async (req, res) => {
    const user = requireUser(req);
    const canReadAny = roleHas(user.role, PERMISSIONS.RETURN_READ_ANY);

    const { returns, meta } = await returnsService.list({
        page: req.query.page,
        limit: req.query.limit,
        status: req.query.status as string | undefined,
        // Staff see everything; a customer is scoped to their own.
        userId: canReadAny ? undefined : user._id,
    });

    return res.status(200).json({ success: true, data: returns, meta });
});

export const singleReturn = asyncHandler(async (req, res) => {
    const user = requireUser(req);

    const request = await returnsService.getOne(req.params.returnId, {
        userId: user._id,
        canReadAny: roleHas(user.role, PERMISSIONS.RETURN_READ_ANY),
    });

    return res.status(200).json({ success: true, data: request });
});

export const decideReturn = asyncHandler(async (req, res) => {
    const request = await returnsService.decide({
        returnId: req.params.returnId,
        approved: req.body.approved,
        note: req.body.note,
        staffId: requireUser(req)._id,
    });

    await auditService.record({
        action: req.body.approved ? "return.approved" : "return.rejected",
        resourceType: "return",
        resourceId: req.params.returnId,
        after: { status: request.status },
        reason: req.body.note,
        req,
    });

    return res.status(200).json({ success: true, data: request });
});

export const receiveReturn = asyncHandler(async (req, res) => {
    const request = await returnsService.markReceived(req.params.returnId);

    await auditService.record({
        action: "return.received",
        resourceType: "return",
        resourceId: req.params.returnId,
        req,
    });

    return res.status(200).json({ success: true, data: request });
});

export const inspectReturn = asyncHandler(async (req, res) => {
    const request = await returnsService.inspect({
        returnId: req.params.returnId,
        decisions: req.body.decisions,
    });

    await auditService.record({
        action: "return.inspected",
        resourceType: "return",
        resourceId: req.params.returnId,
        after: { refundAmount: request.refundAmount, items: request.items.length },
        req,
    });

    return res.status(200).json({ success: true, data: request });
});

export const refundReturn = asyncHandler(async (req, res) => {
    const request = await returnsService.refund({
        returnId: req.params.returnId,
        reference: req.body.reference,
        amount: req.body.amount,
    });

    // Money moved. This is the audit row finance will look for.
    await auditService.record({
        action: "return.refunded",
        resourceType: "return",
        resourceId: req.params.returnId,
        after: { amount: request.refundAmount, reference: request.refundReference },
        req,
    });

    return res.status(200).json({ success: true, data: request });
});
