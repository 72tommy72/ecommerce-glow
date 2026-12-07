import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatDate, formatPrice } from "../../lib/format";
import type { ReturnRequest, ReturnStatus } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import { useT } from "../../context/LocaleContext";

const STATUS_STYLE: Record<ReturnStatus, string> = {
    requested: "bg-surface border-outline-variant text-secondary",
    approved: "bg-surface-container border-outline-variant text-primary",
    received: "bg-surface-container-high border-outline-variant text-primary",
    inspected: "bg-surface-container-highest border-outline-variant text-primary",
    refunded: "bg-primary border-primary text-on-primary",
    rejected: "bg-surface border-outline text-secondary line-through",
};

export const StatusPill = ({ status }: { status: ReturnStatus }) => (
    <span
        className={`inline-block px-2 py-1 border font-label-micro text-label-micro uppercase tracking-widest ${STATUS_STYLE[status]}`}
    >
        {status}
    </span>
);

export default function Returns() {
    const t = useT();
    const [items, setItems] = useState<ReturnRequest[]>([]);
    const [state, setState] = useState({ loading: true, error: null as string | null });

    useEffect(() => {
        api.returns({ limit: 50 })
            .then((result) => {
                setItems(result.items);
                setState({ loading: false, error: null });
            })
            .catch((error) => setState({ loading: false, error: getErrorMessage(error) }));
    }, []);

    if (state.loading) return <Loading label={t("loading_returns")} />;
    if (state.error) return <ErrorState message={state.error} />;

    return (
        <section>
            <div className="flex justify-between items-end mb-stack-lg border-b border-outline-variant pb-4">
                <h2 className="font-display-md text-display-md text-primary">{t("returns")}</h2>
                <Link
                    className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary transition-colors"
                    to="/orders"
                >
                    
                    {t("start_a_return")}
                </Link>
            </div>

            {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-section-v-rhythm border border-dashed border-outline-variant bg-surface-container-lowest">
                    <p className="font-body-main text-body-main text-secondary mb-stack-md">
                        
                        {t("you_have_no_return_requests")}
                    </p>
                    <Link
                        className="font-button-text text-button-text uppercase tracking-widest border border-outline-variant px-6 py-3 hover:bg-surface-container transition-colors"
                        to="/orders"
                    >
                        
                        {t("view_order_history")}
                    </Link>
                </div>
            ) : (
                <div className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
                    <div className="hidden md:grid grid-cols-6 gap-4 p-4 border-b border-outline-variant font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                        <span>{t("request")}</span>
                        <span>{t("order")}</span>
                        <span>{t("opened")}</span>
                        <span>{t("items")}</span>
                        <span>{t("refund")}</span>
                        <span>{t("status")}</span>
                    </div>

                    {items.map((request) => {
                        const orderId =
                            typeof request.order === "object" ? request.order._id : request.order;

                        return (
                            <Link
                                className="grid grid-cols-2 md:grid-cols-6 gap-4 p-4 border-b border-outline-variant last:border-0 items-center font-body-main hover:bg-surface-container-low transition-colors"
                                key={request._id}
                                to={`/account/returns/${request._id}`}
                            >
                                <span className="font-medium text-primary">
                                    
                                    {t("rtn")}{request._id.slice(-6).toUpperCase()}
                                </span>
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
                                <span>
                                    <StatusPill status={request.status} />
                                </span>
                            </Link>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
