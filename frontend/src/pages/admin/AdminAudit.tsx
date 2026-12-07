import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import type { AuditLog } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { adminInputClass } from "../../components/admin/AdminField";
import { useT } from "../../context/LocaleContext";

const stringify = (value: unknown): string => {
    if (value === null || value === undefined) return "—";
    if (typeof value === "object") return JSON.stringify(value, null, 2);
    return String(value);
};

/** Only the keys that actually differ are worth showing. */
const changedKeys = (before?: Record<string, unknown>, after?: Record<string, unknown>) => {
    const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
    return [...keys].filter(
        (key) => JSON.stringify(before?.[key]) !== JSON.stringify(after?.[key])
    );
};

export default function AdminAudit() {
    const t = useT();
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [filters, setFilters] = useState({ action: "", resourceType: "", actor: "" });
    const [state, setState] = useState({ loading: true, error: null as string | null });

    useEffect(() => {
        setState({ loading: true, error: null });

        const params = {
            limit: 100,
            ...(filters.action ? { action: filters.action } : {}),
            ...(filters.resourceType ? { resourceType: filters.resourceType } : {}),
        };

        adminApi
            .auditLogs(params)
            .then((result) => {
                setLogs(result.items);
                setState({ loading: false, error: null });
            })
            .catch((error: unknown) => setState({ loading: false, error: getErrorMessage(error) }));
    }, [filters.action, filters.resourceType]);

    const visible = filters.actor
        ? logs.filter((log) =>
              (log.actorId?.userName ?? log.actorId?.email ?? "")
                  .toLowerCase()
                  .includes(filters.actor.toLowerCase())
          )
        : logs;

    return (
        <div>
            <div className="mb-stack-lg">
                <h3 className="font-display-md text-display-md text-primary">{t("audit_log")}</h3>
                <p className="font-body-main text-secondary mt-2">
                    
                    {t("append_only_by_design_entries_cannot_be_edited_o")}
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-stack-lg">
                <input
                    className={adminInputClass}
                    onChange={(event) =>
                        setFilters((current) => ({ ...current, action: event.target.value }))
                    }
                    placeholder={t("action_e_g_order_status_changed")}
                    value={filters.action}
                />
                <input
                    className={adminInputClass}
                    onChange={(event) =>
                        setFilters((current) => ({ ...current, resourceType: event.target.value }))
                    }
                    placeholder={t("resource_type")}
                    value={filters.resourceType}
                />
                <input
                    className={adminInputClass}
                    onChange={(event) =>
                        setFilters((current) => ({ ...current, actor: event.target.value }))
                    }
                    placeholder={t("actor")}
                    value={filters.actor}
                />
                <button
                    className="h-11 px-4 border border-outline-variant font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container transition-colors"
                    onClick={() => setFilters({ action: "", resourceType: "", actor: "" })}
                    type="button"
                >
                    
                    {t("clear_filters")}
                </button>
            </div>

            {state.loading ? (
                <Loading label={t("loading_audit_log")} />
            ) : state.error ? (
                <ErrorState message={state.error} />
            ) : (
                <div className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
                    <div className="hidden lg:grid grid-cols-[1.2fr_1fr_1.4fr_1fr_1fr_40px] gap-4 px-6 py-4 bg-surface-container-low border-b border-outline-variant font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        <span>{t("timestamp")}</span>
                        <span>{t("actor")}</span>
                        <span>{t("action")}</span>
                        <span>{t("resource")}</span>
                        <span>{t("reason")}</span>
                        <span />
                    </div>

                    {visible.length === 0 ? (
                        <p className="p-6 font-body-main text-secondary">{t("no_entries_match_those_filters")}</p>
                    ) : (
                        visible.map((log) => {
                            const open = expanded === log._id;
                            const keys = changedKeys(log.before, log.after);

                            return (
                                <div className="border-b border-outline-variant last:border-0" key={log._id}>
                                    <button
                                        className="w-full grid grid-cols-2 lg:grid-cols-[1.2fr_1fr_1.4fr_1fr_1fr_40px] gap-4 px-6 py-4 items-center text-start font-body-main hover:bg-surface-container-low transition-colors"
                                        onClick={() => setExpanded(open ? null : log._id)}
                                        type="button"
                                    >
                                        <span className="text-secondary text-[13px]">
                                            {new Date(log.createdAt).toLocaleString()}
                                        </span>
                                        <span className="text-primary truncate">
                                            {log.actorId?.userName ?? log.actorType}
                                            {log.actorRole && (
                                                <span className="text-secondary"> · {log.actorRole}</span>
                                            )}
                                        </span>
                                        <span className="text-primary font-mono text-[13px] truncate">
                                            {log.action}
                                        </span>
                                        <span className="text-secondary truncate">
                                            {log.resourceType}
                                            {log.resourceId
                                                ? ` · ${String(log.resourceId).slice(-6)}`
                                                : ""}
                                        </span>
                                        <span className="text-secondary truncate">{log.reason ?? "—"}</span>
                                        <span className="justify-self-end">
                                            {keys.length > 0 && (
                                                <Icon
                                                    className={`text-secondary transition-transform ${
                                                        open ? "rotate-180" : ""
                                                    }`}
                                                    name="expand_more"
                                                />
                                            )}
                                        </span>
                                    </button>

                                    {open && keys.length > 0 && (
                                        <div className="px-6 pb-6 bg-surface-container-low">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                                                <div>
                                                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-3">
                                                        
                                                        {t("before")}
                                                    </p>
                                                    <dl className="space-y-2">
                                                        {keys.map((key) => (
                                                            <div key={key}>
                                                                <dt className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                                                    {key}
                                                                </dt>
                                                                <dd className="font-mono text-[13px] text-primary break-all whitespace-pre-wrap">
                                                                    {stringify(log.before?.[key])}
                                                                </dd>
                                                            </div>
                                                        ))}
                                                    </dl>
                                                </div>
                                                <div>
                                                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-3">
                                                        
                                                        {t("after")}
                                                    </p>
                                                    <dl className="space-y-2">
                                                        {keys.map((key) => (
                                                            <div key={key}>
                                                                <dt className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                                                    {key}
                                                                </dt>
                                                                <dd className="font-mono text-[13px] text-primary break-all whitespace-pre-wrap">
                                                                    {stringify(log.after?.[key])}
                                                                </dd>
                                                            </div>
                                                        ))}
                                                    </dl>
                                                </div>
                                            </div>

                                            {(log.ip || log.requestId) && (
                                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-6 pt-4 border-t border-outline-variant">
                                                    {log.ip && `IP ${log.ip}`}
                                                    {log.ip && log.requestId && " · "}
                                                    {log.requestId && `Request ${log.requestId}`}
                                                </p>
                                            )}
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
