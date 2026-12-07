import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { listSettingsSchema, resetSettingSchema, updateSettingSchema } from "./settings.validation.js";
import { listSettings, resetSetting, updateSetting } from "./settings.controller.js";

const router = Router();

/** GET /settings — the full set, defaults merged with stored overrides. */
router.get(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.SETTINGS_WRITE),
    isValid(listSettingsSchema),
    listSettings
);

/** PATCH /settings/:key */
router.patch(
    "/:key",
    isAuthenticated,
    requirePermission(PERMISSIONS.SETTINGS_WRITE),
    isValid(updateSettingSchema),
    updateSetting
);

/** DELETE /settings/:key — drop the override, fall back to the default. */
router.delete(
    "/:key",
    isAuthenticated,
    requirePermission(PERMISSIONS.SETTINGS_WRITE),
    isValid(resetSettingSchema),
    resetSetting
);

export default router;
