import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import type { AppNotification } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { adminInputClass } from "../../components/admin/AdminField";
import { useT } from "../../context/LocaleContext";

const STATUSES = ["", "sent", "failed", "suppressed", "pending"];

export default function AdminNotifications() {
    const t = useT();
    const [items, setItems] = useState<AppNotification[]>([]);
    const [filters, setFilters] = useState({ template: "", status: "" });
    const [expanded, setExpanded] = useState<string | null>(null);
    const [state, setState] = useState({ loading: true, error: null as string | null });

    useEffect(() => {
        setState({ loading: true, error: null });

        adminApi
            .notificationHistory({
                limit: 100,
                ...(filters.template ? { template: filters.template } : {}),
                ...(filters.status ? { status: filters.status } : {}),
            })
            .then((result) => {
                setItems(result.items);
                setState({ loading: false, error: null });
            })
            .catch((error: unknown) => setState({ loading: false, error: getErrorMessage(error) }));
    }, [filters.template, filters.status]);

    return (
        <div>
            <div className="mb-stack-lg">
                <h3 className="font-display-md text-display-md text-primary">{t("notification_history")}</h3>
                <p className="font-body-main text-secondary mt-2">
                    
                    {t("every_message_the_system_has_attempted_to_send")}
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-stack-lg">
                <input
                    className={adminInputClass}
                    onChange={(event) =>
                        setFilters((current) => ({ ...current, template: event.target.value }))
                    }
                    placeholder={t("template_name")}
                    value={filters.template}
                />
                <select
                    className={adminInputClass}
                    onChange={(event) =>
                        setFilters((current) => ({ ...current, status: event.target.value }))
                    }
                    value={filters.status}
                >
                    {STATUSES.map((status) => (
                        <option key={status || "any"} value={status}>
                            {status ? status.toUpperCase() : "ANY STATUS"}
                        </option>
                    ))}
                </select>
                <button
                    className="h-11 px-4 border border-outline-variant font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container transition-colors"
                    onClick={() => setFilters({ template: "", status: "" })}
                    type="button"
                >
                    
                    {t("clear_filters")}
                </button>
            </div>

            {state.loading ? (
                <Loading label={t("loading_history")} />
            ) : state.error ? (
                <ErrorState message={state.error} />
            ) : (
                <div className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
                    <div className="hidden lg:grid grid-cols-[1.2fr_1.4fr_1.2fr_0.8fr_0.8fr_40px] gap-4 px-6 py-4 bg-surface-container-low border-b border-outline-variant font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        <span>{t("timestamp")}</span>
                        <span>{t("recipient")}</span>
                        <span>{t("template")}</span>
                        <span>{t("channel")}</span>
                        <span>{t("status")}</span>
                        <span />
                    </div>

                    {items.length === 0 ? (
                        <p className="p-6 font-body-main text-secondary">{t("no_messages_match_those_filters")}</p>
                    ) : (
                        items.map((notification) => {
                            const open = expanded === notification._id;
                            const hasDetail = Boolean(notification.error);

                            return (
                                <div
                                    className="border-b border-outline-variant last:border-0"
                                    key={notification._id}
                                >
                                    <button
                                        className="w-full grid grid-cols-2 lg:grid-cols-[1.2fr_1.4fr_1.2fr_0.8fr_0.8fr_40px] gap-4 px-6 py-4 items-center text-start font-body-main hover:bg-surface-container-low transition-colors"
                                        onClick={() => setExpanded(open ? null : notification._id)}
                                        type="button"
                                    >
                                        <span className="text-secondary text-[13px]">
                                            {new Date(notification.createdAt).toLocaleString()}
                                        </span>
                                        <span className="text-primary truncate">
                                            {notification.email ??
                                                (typeof notification.user === "object"
                                                    ? notification.user.email
                                                    : "—")}
                                        </span>
                                        <span className="text-secondary truncate">
                                            {notification.template}
                                        </span>
                                        <span className="text-secondary capitalize">
                                            {notification.channel.replace("_", "-")}
                                        </span>
                                        <span>
                                            <span
                                                className={`inline-flex px-2 py-1 border font-label-micro text-label-micro uppercase tracking-widest ${
                                                    notification.status === "sent"
                                                        ? "border-primary text-primary"
                                                        : "border-outline-variant text-secondary"
                                                }`}
                                            >
                                                {notification.status}
                                            </span>
                                        </span>
                                        <span className="justify-self-end">
                                            {hasDetail && (
                                                <Icon
                                                    className={`text-secondary transition-transform ${
                                                        open ? "rotate-180" : ""
                                                    }`}
                                                    name="expand_more"
                                                />
                                            )}
                                        </span>
                                    </button>

                                    {open && hasDetail && (
                                        <div className="px-6 pb-6 pt-2 bg-surface-container-low">
                                            <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                                                
                                                {t("failure_reason")}
                                            </p>
                                            <p className="font-mono text-[13px] text-primary break-all whitespace-pre-wrap">
                                                {notification.error}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
}
