import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireUser } from "../../shared/requireUser.js";
import { notificationService } from "./notification.service.js";

export const myNotifications = asyncHandler(async (req, res) => {
    const { notifications, unread, meta } = await notificationService.feed(requireUser(req)._id, {
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: notifications, unread, meta });
});

export const markRead = asyncHandler(async (req, res) => {
    await notificationService.markRead(requireUser(req)._id, req.params.notificationId);

    return res.status(200).json({ success: true, message: "marked as read" });
});

export const markAllRead = asyncHandler(async (req, res) => {
    await notificationService.markAllRead(requireUser(req)._id);

    return res.status(200).json({ success: true, message: "all marked as read" });
});

/** Staff view of what the system actually sent. */
export const deliveryHistory = asyncHandler(async (req, res) => {
    const { notifications, meta } = await notificationService.history({
        page: req.query.page,
        limit: req.query.limit,
        template: req.query.template as string | undefined,
        status: req.query.status as string | undefined,
    });

    return res.status(200).json({ success: true, data: notifications, meta });
});
