import type { Order } from "../types/models";
import type { ListState } from "../types/ui";
import { getErrorMessage } from "../lib/errors";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../lib/api";
import { formatDate, formatPrice } from "../lib/format";
import { ErrorState, Loading } from "../components/Feedback";
import Icon from "../components/Icon";
import { useT } from "../context/LocaleContext";

const FILTERS: { label: string; value: "all" | "open" | "cancelled" }[] = [
    { label: "all_orders", value: "all" },
    { label: "open", value: "open" },
    { label: "cancelled", value: "cancelled" },
];

const OPEN_STATUSES = ["placed", "shipped", "delivered"];

const STATUS_STYLES: Record<string, string> = {
    delivered: "bg-primary text-on-primary",
    shipped: "bg-secondary-container text-on-secondary-container",
    placed: "bg-surface-variant text-on-surface-variant",
    canceled: "bg-error-container text-on-error-container",
    refunded: "bg-error-container text-on-error-container",
};

const PAGE_SIZE = 8;

export default function Orders() {
    const t = useT();
    const navigate = useNavigate();
    const [state, setState] = useState<ListState<Order>>({ items: [], loading: true, error: null });
    const [filter, setFilter] = useState<"all" | "open" | "cancelled">("all");
    const [visible, setVisible] = useState(PAGE_SIZE);

    useEffect(() => {
        api.orders()
            .then((items) => setState({ items, loading: false, error: null }))
            .catch((error: unknown) =>
                setState({ items: [], loading: false, error: getErrorMessage(error) })
            );
    }, []);

    const filtered = useMemo(() => {
        if (filter === "open") return state.items.filter((order) => OPEN_STATUSES.includes(order.status));
        if (filter === "cancelled")
            return state.items.filter((order) => !OPEN_STATUSES.includes(order.status));
        return state.items;
    }, [state.items, filter]);

    if (state.loading) return <Loading label={t("loading_your_orders")} />;
    if (state.error) return <ErrorState message={state.error} />;

    return (
        <div className="max-w-4xl">
            <header className="mb-stack-lg">
                <h1 className="font-display-md text-display-md text-primary mb-2">{t("your_orders")}</h1>
                <p className="text-secondary">{t("track_manage_and_view_your_previous_purchases")}</p>
            </header>

            {state.items.length > 0 && (
                <div className="flex gap-stack-md border-b border-outline-variant pb-stack-md mb-stack-md overflow-x-auto">
                    {FILTERS.map((item) => (
                        <button
                            className={`font-label-micro text-label-micro uppercase pb-1 transition-colors ${
                                filter === item.value
                                    ? "text-primary border-b border-primary"
                                    : "text-secondary hover:text-primary"
                            }`}
                            key={item.value}
                            onClick={() => setFilter(item.value)}
                            type="button"
                        >
                            {t(item.label)}
                        </button>
                    ))}
                </div>
            )}

            {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-section-v-rhythm text-center">
                    <div className="w-16 h-16 bg-surface-container-low rounded-full flex items-center justify-center mb-stack-md">
                        <Icon className="text-secondary !text-3xl" name="shopping_bag" />
                    </div>
                    <h2 className="font-display-mobile text-display-mobile mb-2">{t("no_orders_yet")}</h2>
                    <p className="text-secondary max-w-xs mb-stack-lg">
                        
                        {t("it_looks_like_you_haven_t_placed_any_orders_with")}
                    </p>
                    <Link
                        className="font-button-text text-button-text text-primary underline underline-offset-4 hover:opacity-70 transition-opacity"
                        to="/products"
                    >
                        
                        {t("start_browsing")}
                    </Link>
                </div>
            ) : (
                <>
                    <div className="flex flex-col border border-outline-variant bg-surface-container-lowest overflow-hidden">
                        {filtered.slice(0, visible).map((order) => (
                            <div
                                className="grid grid-cols-2 md:grid-cols-5 gap-stack-md p-stack-lg items-center border-b border-outline-variant last:border-b-0 transition-colors cursor-pointer hover:bg-surface-container-low"
                                key={order._id}
                                onClick={() => navigate(`/orders/${order._id}`)}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter") navigate(`/orders/${order._id}`);
                                }}
                                role="button"
                                tabIndex={0}
                            >
                                <div className="flex flex-col">
                                    <span className="font-label-micro text-label-micro text-secondary uppercase mb-1">
                                        
                                        {t("order_number")}
                                    </span>
                                    <span className="font-medium">#{String(order._id).slice(-6).toUpperCase()}</span>
                                </div>

                                <div className="flex flex-col">
                                    <span className="font-label-micro text-label-micro text-secondary uppercase mb-1">
                                        
                                        {t("date")}
                                    </span>
                                    <span>{formatDate(order.createdAt)}</span>
                                </div>

                                <div className="hidden md:flex flex-col">
                                    <span className="font-label-micro text-label-micro text-secondary uppercase mb-1">
                                        
                                        {t("items")}
                                    </span>
                                    <span>{order.products?.length ?? 0}  {t("items")}</span>
                                </div>

                                <div className="hidden md:flex flex-col">
                                    <span className="font-label-micro text-label-micro text-secondary uppercase mb-1">
                                        
                                        {t("total")}
                                    </span>
                                    <span className="font-medium">{formatPrice(order.finalPrice ?? order.price)}</span>
                                </div>

                                <div className="flex justify-end items-center gap-stack-md">
                                    <span
                                        className={`font-label-micro text-[10px] uppercase px-3 py-1 rounded-full ${
                                            STATUS_STYLES[order.status] ?? "bg-surface-container text-secondary"
                                        }`}
                                    >
                                        {order.status}
                                    </span>
                                    <Icon className="text-secondary !text-sm" name="chevron_right" />
                                </div>
                            </div>
                        ))}
                    </div>

                    {visible < filtered.length && (
                        <div className="mt-stack-lg flex justify-center">
                            <button
                                className="font-button-text text-button-text text-secondary hover:text-primary transition-colors flex items-center gap-2"
                                onClick={() => setVisible((current) => current + PAGE_SIZE)}
                                type="button"
                            >
                                
                                {t("load_more_orders")}
                                <Icon className="!text-sm" name="expand_more" />
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
