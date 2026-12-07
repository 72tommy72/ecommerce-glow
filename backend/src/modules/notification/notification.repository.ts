import { BaseRepository } from "../../shared/baseRepository.js";
import { Notification, type INotification } from "./notification.model.js";

class NotificationRepository extends BaseRepository<INotification> {
    constructor() {
        super(Notification);
    }

    findForUser(userId: string, { skip, limit }: { skip: number; limit: number }) {
        return this.find({ user: userId, channel: "in_app" }, { skip, limit, sort: { createdAt: -1 } });
    }

    countUnread(userId: string) {
        return this.countDocuments({ user: userId, channel: "in_app", readAt: { $exists: false } });
    }

    markAllRead(userId: string) {
        return this.updateMany(
            { user: userId, channel: "in_app", readAt: { $exists: false } },
            { readAt: new Date() }
        );
    }

    /** How many of one template went to one recipient inside a window. */
    countRecent(filter: { user?: string; email?: string; template: string }, sinceMs: number) {
        return this.countDocuments({
            ...filter,
            createdAt: { $gte: new Date(Date.now() - sinceMs) },
        });
    }
}

export const notificationRepository = new NotificationRepository();
