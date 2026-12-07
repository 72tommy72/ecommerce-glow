import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireUser } from "../../shared/requireUser.js";
import { auditService } from "../audit/audit.service.js";
import { settingsService } from "./settings.service.js";

export const listSettings = asyncHandler(async (req, res) => {
    const settings = await settingsService.list(req.query.group as string | undefined);

    return res.status(200).json({ success: true, data: settings });
});

export const updateSetting = asyncHandler(async (req, res) => {
    const previous = await settingsService.list();
    const before = previous.find((setting) => setting.key === req.params.key);

    const setting = await settingsService.set(req.params.key, req.body.value, requireUser(req)._id);

    await auditService.record({
        action: "setting.changed",
        resourceType: "setting",
        resourceId: req.params.key,
        before: { value: before?.value },
        after: { value: setting.value },
        req,
    });

    return res.status(200).json({ success: true, data: setting });
});

export const resetSetting = asyncHandler(async (req, res) => {
    await settingsService.reset(req.params.key);

    await auditService.record({
        action: "setting.reset",
        resourceType: "setting",
        resourceId: req.params.key,
        req,
    });

    return res.status(200).json({ success: true, message: "setting reset to its default" });
});
