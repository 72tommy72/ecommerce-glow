import { useEffect, useState } from "react";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import type { AppNotification } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import { useT } from "../../context/LocaleContext";

/** "2 hours ago" reads better than a date on a feed this recent. */
const relativeTime = (iso: string): string => {
    const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
        ["year", 31536000],
        ["month", 2592000],
        ["day", 86400],
        ["hour", 3600],
        ["minute", 60],
    ];

    for (const [unit, size] of units) {
        if (seconds >= size) {
            const value = Math.floor(seconds / size);
            return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-value, unit);
        }
    }

    return "just now";
};

export default function Notifications() {
    const t = useT();
    const [items, setItems] = useState<AppNotification[]>([]);
    const [unread, setUnread] = useState(0);
    const [state, setState] = useState({ loading: true, error: null as string | null });

    const load = () =>
        api
            .notifications({ limit: 50 })
            .then((result) => {
                setItems(result.items);
                setUnread(result.unread);
                setState({ loading: false, error: null });
            })
            .catch((error) => setState({ loading: false, error: getErrorMessage(error) }));

    useEffect(() => {
        void load();
    }, []);

    const markRead = async (notification: AppNotification) => {
        if (notification.readAt) return;

        // Optimistic: the row is already visually settled before the request lands.
        setItems((current) =>
            current.map((entry) =>
                entry._id === notification._id ? { ...entry, readAt: new Date().toISOString() } : entry
            )
        );
        setUnread((current) => Math.max(current - 1, 0));

        try {
            await api.markNotificationRead(notification._id);
        } catch {
            await load();
        }
    };

    const markAll = async () => {
        setItems((current) =>
            current.map((entry) => ({ ...entry, readAt: entry.readAt ?? new Date().toISOString() }))
        );
        setUnread(0);
        try {
            await api.markAllNotificationsRead();
        } catch {
            await load();
        }
    };

    if (state.loading) return <Loading label={t("loading_notifications")} />;
    if (state.error) return <ErrorState message={state.error} />;

    return (
        <section>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-stack-md mb-stack-lg border-b border-outline-variant pb-4">
                <div>
                    <h2 className="font-display-md text-display-md text-primary">{t("notifications")}</h2>
                    {unread > 0 && (
                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-1">
                            {unread}  {t("unread")}
                        </p>
                    )}
                </div>
                <button
                    className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary transition-colors text-start md:text-right disabled:opacity-40"
                    disabled={unread === 0}
                    onClick={markAll}
                    type="button"
                >
                    
                    {t("mark_all_as_read")}
                </button>
            </div>

            {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-section-v-rhythm border border-dashed border-outline-variant bg-surface-container-lowest">
                    <p className="font-body-main text-secondary">{t("nothing_here_yet")}</p>
                </div>
            ) : (
                <div className="flex flex-col">
                    {items.map((notification) => {
                        const isUnread = !notification.readAt;

                        return (
                            <button
                                className={`flex gap-stack-md items-start p-stack-md text-start border-b border-outline-variant transition-colors hover:bg-surface-container-low ${
                                    isUnread ? "bg-surface-container-lowest" : ""
                                }`}
                                key={notification._id}
                                onClick={() => markRead(notification)}
                                type="button"
                            >
                                <span
                                    className={`mt-2 w-2 h-2 rounded-full flex-shrink-0 ${
                                        isUnread ? "bg-primary" : "bg-transparent"
                                    }`}
                                />
                                <span className="flex-1 min-w-0">
                                    <span className="flex justify-between items-baseline gap-4 mb-1">
                                        <span
                                            className={`font-body-main text-body-main text-primary ${
                                                isUnread ? "font-medium" : ""
                                            }`}
                                        >
                                            {notification.subject ?? notification.template}
                                        </span>
                                        <span className="font-label-micro text-label-micro text-secondary whitespace-nowrap">
                                            {relativeTime(notification.createdAt)}
                                        </span>
                                    </span>
                                    <span className="font-body-main text-body-main text-secondary line-clamp-1 block">
                                        {/* Bodies are rendered HTML e-mails; strip the tags for the feed. */}
                                        {(notification.body ?? "").replace(/<[^>]*>/g, " ").trim()}
                                    </span>
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
