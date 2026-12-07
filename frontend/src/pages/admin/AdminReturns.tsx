import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatDate, formatPrice } from "../../lib/format";
import type { ReturnRequest, ReturnStatus } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import { useT } from "../../context/LocaleContext";

const FILTERS: Array<ReturnStatus | "all"> = [
    "all",
    "requested",
    "approved",
    "rejected",
    "received",
    "inspected",
    "refunded",
];

export default function AdminReturns() {
    const t = useT();
    const [items, setItems] = useState<ReturnRequest[]>([]);
    const [filter, setFilter] = useState<ReturnStatus | "all">("all");
    const [state, setState] = useState({ loading: true, error: null as string | null });

    useEffect(() => {
        setState((current) => ({ ...current, loading: true }));
        adminApi
            .returns({ limit: 100, ...(filter === "all" ? {} : { status: filter }) })
            .then((result) => {
                setItems(result.items);
                setState({ loading: false, error: null });
            })
            .catch((error: unknown) => setState({ loading: false, error: getErrorMessage(error) }));
    }, [filter]);

    return (
        <div>
            <div className="flex flex-wrap justify-between items-end gap-4 mb-stack-lg">
                <h3 className="font-display-md text-display-md text-primary">{t("returns")}</h3>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2 mb-stack-lg">
                {FILTERS.map((option) => {
                    const active = option === filter;
                    return (
                        <button
                            className={`px-4 py-2 font-button-text text-button-text uppercase tracking-widest whitespace-nowrap transition-colors ${
                                active
                                    ? "bg-primary text-on-primary"
                                    : "border border-outline-variant text-primary hover:bg-surface-container"
                            }`}
                            key={option}
                            onClick={() => setFilter(option)}
                            type="button"
                        >
                            {option}
                        </button>
                    );
                })}
            </div>

            {state.loading ? (
                <Loading label={t("loading_returns")} />
            ) : state.error ? (
                <ErrorState message={state.error} />
            ) : items.length === 0 ? (
                <p className="font-body-main text-secondary py-stack-lg border-t border-outline-variant">
                    
                    {t("no_return_requests_with_that_status")}
                </p>
            ) : (
                <div className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
                    <div className="hidden lg:grid grid-cols-7 gap-4 px-6 py-4 bg-surface-container-low border-b border-outline-variant font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                        <span>{t("request")}</span>
                        <span>{t("customer")}</span>
                        <span>{t("order")}</span>
                        <span>{t("date")}</span>
                        <span>{t("items")}</span>
                        <span>{t("amount")}</span>
                        <span>{t("status")}</span>
                    </div>

                    {items.map((request) => {
                        const customer =
                            typeof request.user === "object" ? request.user.userName : "—";
                        const orderId =
                            typeof request.order === "object" ? request.order._id : request.order;

                        return (
                            <Link
                                className="grid grid-cols-2 lg:grid-cols-7 gap-4 px-6 py-5 border-b border-outline-variant last:border-0 items-center font-body-main hover:bg-surface-container-low transition-colors group"
                                key={request._id}
                                to={`/admin/returns/${request._id}`}
                            >
                                <span className="font-medium text-primary group-hover:underline">
                                    
                                    {t("req")}{request._id.slice(-6).toUpperCase()}
                                </span>
                                <span className="text-primary truncate">{customer}</span>
                                <span className="text-secondary">
                                    
                                    {t("ord")}{String(orderId).slice(-6).toUpperCase()}
                                </span>
                                <span className="text-secondary">{formatDate(request.createdAt)}</span>
                                <span className="text-primary">
                                    {request.items.reduce((total, item) => total + item.quantity, 0)}
                                </span>
                                <span className="text-primary">
                                    {request.refundAmount ? formatPrice(request.refundAmount) : "—"}
                                </span>
                                <span className="inline-flex items-center px-2 py-1 border border-outline-variant font-label-micro text-label-micro uppercase tracking-widest text-secondary w-fit">
                                    {request.status}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
