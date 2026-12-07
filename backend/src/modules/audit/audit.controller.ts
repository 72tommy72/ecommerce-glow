import { asyncHandler } from "../../shared/asyncHandler.js";
import { auditService } from "./audit.service.js";

export const listAuditLogs = asyncHandler(async (req, res) => {
    const { logs, meta } = await auditService.list({
        page: req.query.page,
        limit: req.query.limit,
        action: req.query.action as string | undefined,
        resourceType: req.query.resourceType as string | undefined,
        actorId: req.query.actorId as string | undefined,
    });

    return res.status(200).json({ success: true, data: logs, meta });
});
