import type { Order } from "../types/models";
import { getErrorMessage } from "../lib/errors";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { formatDate, formatPrice, objectOf, productImage } from "../lib/format";
import { ErrorState, Loading } from "../components/Feedback";
import Icon from "../components/Icon";
import StatusPill from "../components/StatusPill";
import { useT } from "../context/LocaleContext";

const STEPS = ["placed", "processing", "shipped", "delivered"];

/** Maps the order state onto the four visual steps of the tracker. */
const reachedStep = (order: Order): number => {
    if (order.status === "delivered") return 3;
    if (order.status === "shipped") return 2;
    if (order.isPaid || order.payment === "cash") return 1;
    return 0;
};

export default function OrderDetails() {
    const t = useT();
    const { orderId } = useParams();
    const { user } = useAuth();
    const [state, setState] = useState<{ order: Order | null; loading: boolean; error: string | null }>({
        order: null,
        loading: true,
        error: null,
    });
    const [cancelling, setCancelling] = useState(false);

    const load = () => {
        api.order(orderId)
            .then((order) => setState({ order, loading: false, error: null }))
            .catch((error: unknown) =>
                setState({ order: null, loading: false, error: getErrorMessage(error) })
            );
    };

    useEffect(load, [orderId]);

    const cancel = async () => {
        setCancelling(true);
        try {
            await api.cancelOrder(orderId);
            load();
        } catch (error) {
            setState((current) => ({ ...current, error: getErrorMessage(error) }));
        } finally {
            setCancelling(false);
        }
    };

    if (state.loading) return <Loading label={t("loading_order")} />;
    if (state.error) return <ErrorState message={state.error} />;

    const { order } = state;
    if (!order) return null;

    const current = reachedStep(order);
    const isVoid = order.status === "canceled" || order.status === "refunded";
    const canCancel = !isVoid && order.status !== "shipped" && order.status !== "delivered";
    const discount = (order.price ?? 0) - (order.finalPrice ?? order.price ?? 0);

    return (
        <main className="max-w-max-width mx-auto px-margin pt-[120px] pb-section-v-rhythm">
            <header className="mb-stack-lg">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-stack-md">
                    <div>
                        <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2 block">
                            
                            {t("order_2")}{String(order._id).slice(-8).toUpperCase()}
                        </span>
                        <h1 className="font-display-lg text-display-lg text-primary">{t("details")}</h1>
                    </div>
                    <div className="flex items-center gap-stack-md">
                        <StatusPill status={order.status} />
                        <p className="font-body-main text-secondary">{t("ordered_on")} {formatDate(order.createdAt)}</p>
                    </div>
                </div>
            </header>

            {/* Status Tracker */}
            {!isVoid && (
                <section className="mt-section-v-rhythm">
                    <div className="max-w-3xl mx-auto">
                        <div className="flex items-center justify-between relative px-2">
                            {STEPS.map((step, index) => (
                                <span className="contents" key={step}>
                                    {index > 0 && (
                                        <div className={`order-step-line mx-4 ${index <= current ? "active" : ""}`} />
                                    )}
                                    <div
                                        className={`flex flex-col items-center z-10 ${index <= current ? "" : "opacity-40"}`}
                                    >
                                        <div
                                            className={`w-2.5 h-2.5 rounded-full mb-4 ${index <= current ? "bg-primary" : "bg-outline"}`}
                                        />
                                        <span
                                            className={`font-label-micro text-label-micro uppercase ${index <= current ? "text-primary" : "text-secondary"}`}
                                        >
                                            {step}
                                        </span>
                                    </div>
                                </span>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Items */}
            <section className="mt-section-v-rhythm">
                <div className="border-t border-outline-variant pt-stack-lg">
                    <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-stack-md">
                        
                        {t("items_2")}{order.products?.length ?? 0})
                    </h3>

                    <div className="space-y-gutter">
                        {(order.products ?? []).map((item) => (
                            <div
                                className="flex items-center gap-gutter py-4 border-b border-outline-variant/30 last:border-0"
                                key={objectOf(item.productId)?._id ?? item.name}
                            >
                                <div className="w-24 h-32 bg-surface-container-low flex-shrink-0 border border-outline-variant overflow-hidden">
                                    <img
                                        alt={item.name}
                                        className="w-full h-full object-cover"
                                        src={productImage(objectOf(item.productId))}
                                    />
                                </div>
                                <div className="flex-grow grid grid-cols-1 md:grid-cols-12 gap-stack-md items-center">
                                    <div className="md:col-span-6">
                                        <h4 className="font-body-main text-primary font-medium">{item.name}</h4>
                                        <p className="font-label-micro text-secondary uppercase mt-1">
                                            {formatPrice(item.itemPrice)}  {t("each")}
                                        </p>
                                    </div>
                                    <div className="md:col-span-3">
                                        <p className="font-body-main text-secondary">{t("qty_2")} {item.quantity}</p>
                                    </div>
                                    <div className="md:col-span-3 text-end">
                                        <p className="font-body-main text-primary">{formatPrice(item.totalPrice)}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Shipping & Payment */}
            <section className="mt-section-v-rhythm grid grid-cols-1 md:grid-cols-2 gap-gutter">
                <div className="border border-outline-variant p-stack-lg">
                    <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                        
                        {t("shipping_address")}
                    </h3>
                    <div className="font-body-main text-primary space-y-1">
                        <p className="font-medium">{user?.userName}</p>
                        <p>{order.address}</p>
                        <p className="text-secondary">{order.phone}</p>
                    </div>
                </div>

                <div className="border border-outline-variant p-stack-lg">
                    <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                        
                        {t("payment_method")}
                    </h3>
                    <div className="font-body-main text-primary space-y-1">
                        <div className="flex items-center gap-2 mb-2">
                            <Icon className="text-secondary" name={order.payment === "visa" ? "credit_card" : "payments"} />
                            <p className="font-medium">{order.payment === "visa" ? "Card" : "Cash on delivery"}</p>
                        </div>
                        <p className="text-secondary">{order.isPaid ? "Payment confirmed" : "Awaiting payment"}</p>

                        {order.invoice?.url && (
                            <div className="mt-6 pt-4 border-t border-outline-variant/30">
                                <a
                                    className="font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-outline-variant hover:border-primary pb-0.5"
                                    href={order.invoice.url}
                                    rel="noreferrer"
                                    target="_blank"
                                >
                                    
                                    {t("download_invoice")}
                                </a>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* Totals */}
            <section className="mt-section-v-rhythm max-w-sm ms-auto">
                <div className="space-y-4">
                    <div className="flex justify-between items-center text-secondary">
                        <span className="font-body-main">{t("subtotal")}</span>
                        <span className="font-body-main">{formatPrice(order.price)}</span>
                    </div>
                    <div className="flex justify-between items-center text-secondary">
                        <span className="font-body-main">
                            
                            {t("delivery")}{order.shippingMethod?.name ? ` (${order.shippingMethod.name})` : ""}
                        </span>
                        <span className="font-body-main">
                            {order.shippingCents ? formatPrice(order.shippingCents) : "Free"}
                        </span>
                    </div>
                    {(order.taxCents ?? 0) > 0 && (
                        <div className="flex justify-between items-center text-secondary">
                            <span className="font-body-main">
                                
                                {t("tax")}{order.taxRate ? ` (${order.taxRate}%)` : ""}
                            </span>
                            <span className="font-body-main">{formatPrice(order.taxCents ?? 0)}</span>
                        </div>
                    )}
                    {discount > 0 && (
                        <div className="flex justify-between items-center text-primary font-medium">
                            <span className="font-body-main">{t("discount_2")}{order.coupon?.name})</span>
                            <span className="font-body-main">-{formatPrice(discount)}</span>
                        </div>
                    )}
                    <div className="pt-4 border-t border-primary">
                        <div className="flex justify-between items-center text-primary">
                            <span className="font-display-md text-[20px] font-bold">{t("total")}</span>
                            <span className="font-display-md text-[20px] font-bold">
                                {formatPrice(order.finalPrice ?? order.price)}
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {order.status === "delivered" && (
                <section className="mt-section-v-rhythm border-t border-outline-variant pt-stack-lg flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="font-button-text text-button-text uppercase tracking-widest text-primary mb-1">
                            
                            {t("something_wrong_with_this_order")}
                        </p>
                        <p className="font-body-main text-secondary">
                            
                            {t("returns_close_a_set_number_of_days_after_deliver")}
                        </p>
                    </div>
                    <Link
                        className="px-6 py-3 border border-outline-variant font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container transition-colors"
                        to={`/account/returns/new/${order._id}`}
                    >
                        
                        {t("request_a_return")}
                    </Link>
                </section>
            )}

            <div className="mt-section-v-rhythm flex items-center justify-between border-t border-outline-variant pt-stack-lg">
                <Link
                    className="text-secondary hover:text-primary transition-colors flex items-center gap-2 group"
                    to="/orders"
                >
                    <Icon className="ltr:group-hover:-translate-x-1 rtl:group-hover:translate-x-1 transition-transform" name="arrow_back" />
                    
                    {t("all_orders_2")}
                </Link>

                {canCancel && (
                    <button
                        className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container hover:opacity-70 transition-opacity disabled:opacity-40"
                        disabled={cancelling}
                        onClick={cancel}
                        type="button"
                    >
                        {cancelling ? "Cancelling…" : "Cancel order"}
                    </button>
                )}
            </div>
        </main>
    );
}
