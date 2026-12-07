import type { Order, OrderStatus, Product } from "../../types/models";
import { getErrorMessage } from "../../lib/errors";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { adminApi } from "../../lib/api";
import { formatDate, formatPrice, productImage } from "../../lib/format";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import StatusPill from "../../components/StatusPill";
import { useT } from "../../context/LocaleContext";

const STATUSES: OrderStatus[] = ["placed", "shipped", "delivered", "canceled", "refunded"];

interface State {
    order: Order | null;
    loading: boolean;
    error: string | null;
}

/**
 * Admin view of a single order. The storefront screen only ever shows the
 * customer their own order, so the console needs its own read-only view
 * with the status control attached.
 */
export default function AdminOrderDetail() {
    const t = useT();
    const { orderId = "" } = useParams<{ orderId: string }>();
    const [state, setState] = useState<State>({ order: null, loading: true, error: null });
    const [busy, setBusy] = useState(false);

    const load = useCallback(() => {
        api.order(orderId)
            .then((order) => setState({ order, loading: false, error: null }))
            .catch((error) => setState({ order: null, loading: false, error: getErrorMessage(error) }));
    }, [orderId]);

    useEffect(load, [load]);

    const changeStatus = async (status: OrderStatus) => {
        setBusy(true);
        try {
            await adminApi.setOrderStatus(orderId, status);
            load();
        } catch (error) {
            setState((current) => ({ ...current, error: getErrorMessage(error) }));
        } finally {
            setBusy(false);
        }
    };

    if (state.loading) return <Loading label={t("loading_order")} />;
    if (state.error) return <ErrorState message={state.error} />;

    const { order } = state;
    if (!order) return null;

    const customer = typeof order.user === "object" ? order.user : undefined;
    const discount = (order.price ?? 0) - (order.finalPrice ?? order.price ?? 0);
    const isFinal = order.status === "canceled" || order.status === "refunded";

    return (
        <div className="max-w-[1000px] mx-auto">
            <Link
                className="text-secondary hover:text-primary transition-colors flex items-center gap-2 group mb-stack-lg w-fit"
                to="/admin/orders"
            >
                <Icon className="ltr:group-hover:-translate-x-1 rtl:group-hover:translate-x-1 transition-transform" name="arrow_back" />
                
                {t("order_registry_2")}
            </Link>

            <header className="flex flex-col md:flex-row md:items-end justify-between gap-stack-md border-b border-outline-variant pb-stack-md mb-stack-lg">
                <div>
                    <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2 block">
                        
                        {t("order_2")}{String(order._id).slice(-10).toUpperCase()}
                    </span>
                    <h3 className="font-display-lg text-display-lg text-primary tracking-tight">{t("order_detail")}</h3>
                    <p className="text-secondary mt-1">{t("placed_on")} {formatDate(order.createdAt)}</p>
                </div>

                <div className="flex items-center gap-stack-md">
                    <StatusPill status={order.status} />
                    <select
                        className="bg-surface-container-lowest border border-outline-variant px-3 py-2 text-xs text-primary focus:outline-none cursor-pointer disabled:opacity-40"
                        disabled={busy || isFinal}
                        onChange={(event) => changeStatus(event.target.value as OrderStatus)}
                        value={order.status}
                    >
                        {STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {status}
                            </option>
                        ))}
                    </select>
                </div>
            </header>

            {/* Items */}
            <section className="bg-surface-container-lowest border border-outline-variant overflow-hidden mb-gutter">
                <div className="px-6 py-4 border-b border-outline-variant">
                    <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        
                        {t("items_2")}{order.products?.length ?? 0})
                    </h4>
                </div>

                <table className="w-full text-start border-collapse">
                    <tbody className="divide-y divide-outline-variant">
                        {(order.products ?? []).map((item, index) => {
                            const product = typeof item.productId === "object" ? (item.productId as Product) : undefined;

                            return (
                                <tr key={product?._id ?? `${item.name}-${index}`}>
                                    <td className="px-6 py-4 w-24">
                                        <div className="w-16 h-20 bg-surface-container border border-outline-variant overflow-hidden">
                                            <img
                                                alt={item.name}
                                                className="w-full h-full object-cover"
                                                src={productImage(product)}
                                            />
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {product ? (
                                            <Link className="font-medium text-primary hover:opacity-70" to={`/product/${product._id}`}>
                                                {item.name}
                                            </Link>
                                        ) : (
                                            <span className="font-medium text-primary">{item.name}</span>
                                        )}
                                        <p className="font-label-micro text-secondary uppercase mt-1">
                                            {formatPrice(item.itemPrice)}  {t("each")}
                                        </p>
                                    </td>
                                    <td className="px-6 py-4 text-secondary">{t("qty_2")} {item.quantity}</td>
                                    <td className="px-6 py-4 text-end font-medium">{formatPrice(item.totalPrice)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </section>

            {/* Customer, shipping, payment */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter mb-gutter">
                <div className="bg-surface-container-lowest border border-outline-variant p-6">
                    <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                        
                        {t("customer")}
                    </h4>
                    <p className="font-medium text-primary">{customer?.userName ?? "—"}</p>
                    <p className="text-secondary">{customer?.email ?? ""}</p>
                    <p className="text-secondary mt-2">{order.phone}</p>
                </div>

                <div className="bg-surface-container-lowest border border-outline-variant p-6">
                    <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                        
                        {t("shipping_address")}
                    </h4>
                    <p className="text-primary">{order.address}</p>
                </div>

                <div className="bg-surface-container-lowest border border-outline-variant p-6">
                    <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                        
                        {t("payment")}
                    </h4>
                    <div className="flex items-center gap-2 mb-2">
                        <Icon className="text-secondary" name={order.payment === "visa" ? "credit_card" : "payments"} />
                        <p className="font-medium text-primary">
                            {order.payment === "visa" ? "Card" : "Cash on delivery"}
                        </p>
                    </div>
                    <p className="text-secondary">{order.isPaid ? "Payment confirmed" : "Awaiting payment"}</p>

                    {order.invoice?.url && (
                        <a
                            className="font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-outline-variant hover:border-primary pb-0.5 inline-block mt-4"
                            href={order.invoice.url}
                            rel="noreferrer"
                            target="_blank"
                        >
                            
                            {t("download_invoice")}
                        </a>
                    )}
                </div>
            </section>

            {/* Totals */}
            <section className="max-w-sm ms-auto">
                <div className="space-y-4">
                    <div className="flex justify-between items-center text-secondary">
                        <span className="font-body-main">{t("subtotal")}</span>
                        <span className="font-body-main">{formatPrice(order.price)}</span>
                    </div>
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
        </div>
    );
}
