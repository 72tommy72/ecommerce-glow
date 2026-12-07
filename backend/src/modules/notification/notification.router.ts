import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { feedSchema, historySchema, markReadSchema } from "./notification.validation.js";
import {
    deliveryHistory,
    markAllRead,
    markRead,
    myNotifications,
} from "./notification.controller.js";

const router = Router();

/** GET /notification — the caller's own in-app feed. */
router.get("/", isAuthenticated, isValid(feedSchema), myNotifications);

/** GET /notification/history — staff: every send, with its delivery status. */
router.get(
    "/history",
    isAuthenticated,
    requirePermission(PERMISSIONS.USER_READ),
    isValid(historySchema),
    deliveryHistory
);

router.patch("/read-all", isAuthenticated, markAllRead);
router.patch("/:notificationId/read", isAuthenticated, isValid(markReadSchema), markRead);

export default router;
