import type { Order } from "../types/models";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../lib/api";
import Icon from "../components/Icon";
import { useT } from "../context/LocaleContext";

export default function OrderConfirmed() {
    const t = useT();
    const { state } = useLocation();
    const [order, setOrder] = useState<Order | null>(null);

    useEffect(() => {
        // the newest order is the one that was just placed
        api.orders()
            .then((orders) => setOrder(orders?.[0] ?? null))
            .catch(() => setOrder(null));
    }, []);

    return (
        <main className="min-h-[70vh] flex flex-col items-center justify-center max-w-max-width mx-auto px-margin py-section-v-rhythm text-center fade-in">
            <div className="mb-stack-lg flex justify-center">
                <div className="w-20 h-20 rounded-full border border-outline-variant flex items-center justify-center">
                    <Icon className="text-primary !text-[40px]" name="check" />
                </div>
            </div>

            <h1 className="font-display-md text-display-md text-on-surface mb-stack-sm">{t("order_placed")}</h1>

            <p className="font-mono text-secondary text-body-main mb-stack-lg tracking-tight">
                {order ? `#${String(order._id).slice(-8).toUpperCase()}` : state?.message}
            </p>

            <div className="mb-section-v-rhythm">
                {order?.invoice?.url ? (
                    <a
                        className="font-label-micro text-label-micro text-primary uppercase tracking-widest border-b border-outline-variant hover:border-primary transition-colors pb-0.5 inline-block"
                        href={order.invoice.url}
                        rel="noreferrer"
                        target="_blank"
                    >
                        
                        {t("download_invoice")}
                    </a>
                ) : (
                    <span className="font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                        
                        {t("the_invoice_is_on_its_way_to_your_inbox")}
                    </span>
                )}
            </div>

            <div className="flex flex-col md:flex-row items-center justify-center gap-stack-lg w-full md:w-auto">
                <Link
                    className="w-full md:w-auto px-stack-lg py-4 border border-outline-variant font-button-text text-button-text text-on-surface hover:bg-surface-container transition-all duration-200 text-center"
                    to={order ? `/orders/${order._id}` : "/orders"}
                >
                    
                    {t("view_order")}
                </Link>
                <Link
                    className="w-full md:w-auto px-stack-lg py-4 border border-outline-variant font-button-text text-button-text text-on-surface hover:bg-surface-container transition-all duration-200 text-center"
                    to="/products"
                >
                    
                    {t("continue_shopping_2")}
                </Link>
            </div>
        </main>
    );
}
