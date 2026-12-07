import type { Order } from "../../types/models";
import type { ListState } from "../../types/ui";
import { getErrorMessage } from "../../lib/errors";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { adminApi } from "../../lib/api";
import { formatDate, formatPrice, objectOf } from "../../lib/format";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

const STATUS_FILTERS = [
    { label: "all_orders", value: "" },
    { label: "placed", value: "placed" },
    { label: "shipped", value: "shipped" },
    { label: "delivered", value: "delivered" },
    { label: "canceled", value: "canceled" },
];

const NEXT_STATUSES = ["placed", "shipped", "delivered", "canceled", "refunded"];
const PAGE_SIZE = 15;

const initials = (name = ""): string =>
    name
        .split(" ")
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase() || "—";

export default function AdminOrders() {
    const t = useT();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const [state, setState] = useState<ListState<Order>>({
        items: [],
        meta: null,
        loading: true,
        error: null,
    });
    const [busy, setBusy] = useState<string | null>(null);

    const query = useMemo(
        () => ({
            page: searchParams.get("page") ?? 1,
            limit: PAGE_SIZE,
            status: searchParams.get("status") ?? undefined,
            isPaid: searchParams.get("isPaid") ?? undefined,
        }),
        [searchParams]
    );

    const load = () => {
        setState((current) => ({ ...current, loading: true }));
        adminApi
            .orders(query)
            .then(({ items, meta }) => setState({ items, meta, loading: false, error: null }))
            .catch((error: unknown) =>
                setState({ items: [], meta: null, loading: false, error: getErrorMessage(error) })
            );
    };

    useEffect(load, [query]);

    const patchParams = (patch: Record<string, string | number | undefined>, keepPage = false) => {
        const next = new URLSearchParams(searchParams);
        Object.entries(patch).forEach(([key, value]) => {
            if (!value) next.delete(key);
            else next.set(key, String(value));
        });
        if (!keepPage) next.delete("page");
        setSearchParams(next);
    };

    const changeStatus = async (order: Order, status: string) => {
        setBusy(order._id);
        try {
            await adminApi.setOrderStatus(order._id, status);
            load();
        } catch (error) {
            setState((current) => ({ ...current, error: getErrorMessage(error) }));
        } finally {
            setBusy(null);
        }
    };

    const activeStatus = searchParams.get("status") ?? "";
    const currentPage = Number(state.meta?.page ?? 1);
    const totalPages = state.meta?.totalPages ?? 1;

    return (
        <div className="flex flex-col gap-stack-lg max-w-max-width">
            <div className="flex justify-between items-end">
                <div>
                    <h2 className="font-display-lg text-display-lg text-primary">{t("order_registry")}</h2>
                    <p className="text-secondary mt-1">{t("manage_and_track_customer_transactions")}</p>
                </div>
            </div>

            {/* Filter bar */}
            <div className="bg-surface-container-lowest border border-outline-variant p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                    {STATUS_FILTERS.map((filter) => (
                        <button
                            className={`px-4 py-2 text-button-text font-button-text transition-all ${
                                activeStatus === filter.value
                                    ? "bg-primary text-on-primary"
                                    : "text-secondary border border-outline-variant hover:bg-surface-container-low"
                            }`}
                            key={t(filter.label)}
                            onClick={() => patchParams({ status: filter.value })}
                            type="button"
                        >
                            {t(filter.label)}
                        </button>
                    ))}
                </div>

                <select
                    className="px-4 py-2 bg-surface-container-lowest border border-outline-variant text-sm focus:outline-none"
                    onChange={(event) => patchParams({ isPaid: event.target.value })}
                    value={searchParams.get("isPaid") ?? ""}
                >
                    <option value="">{t("any_payment")}</option>
                    <option value="true">{t("paid")}</option>
                    <option value="false">{t("unpaid")}</option>
                </select>
            </div>

            {/* Table */}
            <div className="bg-surface-container-lowest border border-outline-variant overflow-hidden">
                {state.loading && <Loading label={t("loading_orders")} />}
                {state.error && <ErrorState message={state.error} />}

                {!state.loading && !state.error && (
                    <div className="overflow-x-auto">
                        <table className="w-full text-start border-collapse">
                            <thead>
                                <tr className="bg-surface-container-low border-b border-outline-variant">
                                    {["Order Number", "Customer", "Date", "Total Amount", "Payment", "Status"].map((header) => (
                                        <th
                                            className="px-6 py-4 font-label-micro text-secondary uppercase tracking-widest text-[10px]"
                                            key={header}
                                        >
                                            {header}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant">
                                {state.items.map((order) => (
                                    <tr className="hover:bg-surface-container-lowest transition-colors" key={order._id}>
                                        <td className="px-6 py-4">
                                            <button
                                                className="font-mono text-xs tracking-tight text-primary hover:underline underline-offset-4"
                                                onClick={() => navigate(`/admin/orders/${order._id}`)}
                                                type="button"
                                            >
                                                #{String(order._id).slice(-10).toUpperCase()}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center font-bold text-[10px]">
                                                    {initials(objectOf(order.user)?.userName)}
                                                </div>
                                                <span className="text-sm font-medium">{objectOf(order.user)?.userName ?? "—"}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-secondary">{formatDate(order.createdAt)}</td>
                                        <td className="px-6 py-4 text-sm font-bold">
                                            {formatPrice(order.finalPrice ?? order.price)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span
                                                className={`px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase ${
                                                    order.isPaid ? "border-outline text-primary" : "border-error text-error"
                                                }`}
                                            >
                                                {order.isPaid ? "Paid" : "Unpaid"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <select
                                                className="bg-surface-container-lowest border border-outline-variant px-3 py-1.5 text-xs text-primary focus:outline-none cursor-pointer disabled:opacity-40"
                                                disabled={
                                                    busy === order._id ||
                                                    order.status === "canceled" ||
                                                    order.status === "refunded"
                                                }
                                                onChange={(event) => changeStatus(order, event.target.value)}
                                                value={order.status}
                                            >
                                                {NEXT_STATUSES.map((status) => (
                                                    <option key={status} value={status}>
                                                        {status}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {state.meta && (
                    <div className="px-6 py-4 bg-surface-container-low border-t border-outline-variant flex items-center justify-between">
                        <span className="text-xs text-secondary font-label-micro uppercase tracking-widest">
                            
                            {t("showing")} {state.items.length}  {t("of")} {state.meta.total}  {t("orders_2")}
                        </span>
                        <div className="flex items-center gap-1">
                            <button
                                className="w-8 h-8 flex items-center justify-center hover:bg-surface-container transition-colors disabled:opacity-30"
                                disabled={currentPage <= 1}
                                onClick={() => patchParams({ page: currentPage - 1 }, true)}
                                type="button"
                            >
                                <Icon className="!text-sm" name="chevron_left" />
                            </button>
                            <span className="px-3 text-xs font-bold">
                                {currentPage} / {totalPages}
                            </span>
                            <button
                                className="w-8 h-8 flex items-center justify-center hover:bg-surface-container transition-colors disabled:opacity-30"
                                disabled={currentPage >= totalPages}
                                onClick={() => patchParams({ page: currentPage + 1 }, true)}
                                type="button"
                            >
                                <Icon className="!text-sm" name="chevron_right" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
