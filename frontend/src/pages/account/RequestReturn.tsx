import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatPrice, productImage } from "../../lib/format";
import type { Order, Product, ReturnReason } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

const REASONS: Array<{ value: ReturnReason; label: string }> = [
    { value: "damaged", label: "damaged" },
    { value: "wrong_item", label: "wrong_item" },
    { value: "not_as_described", label: "not_as_described" },
    { value: "changed_mind", label: "changed_mind" },
    { value: "arrived_late", label: "arrived_late" },
    { value: "other", label: "other" },
];

interface LineState {
    selected: boolean;
    quantity: number;
    reason: ReturnReason | "";
}

export default function RequestReturn() {
    const t = useT();
    const { orderId = "" } = useParams<{ orderId: string }>();
    const navigate = useNavigate();

    const [order, setOrder] = useState<Order | null>(null);
    const [lines, setLines] = useState<Record<string, LineState>>({});
    const [comment, setComment] = useState("");
    const [status, setStatus] = useState({ loading: true, submitting: false, error: null as string | null });

    useEffect(() => {
        api.order(orderId)
            .then((loaded) => {
                setOrder(loaded);
                setLines(
                    Object.fromEntries(
                        (loaded.products ?? []).map((item) => [
                            String(typeof item.productId === "object" ? item.productId._id : item.productId),
                            { selected: false, quantity: 1, reason: "" as const },
                        ])
                    )
                );
                setStatus({ loading: false, submitting: false, error: null });
            })
            .catch((error) =>
                setStatus({ loading: false, submitting: false, error: getErrorMessage(error) })
            );
    }, [orderId]);

    const update = (productId: string, patch: Partial<LineState>) =>
        setLines((current) => ({ ...current, [productId]: { ...current[productId]!, ...patch } }));

    const selected = useMemo(
        () =>
            (order?.products ?? []).filter((item) => {
                const id = String(typeof item.productId === "object" ? item.productId._id : item.productId);
                return lines[id]?.selected;
            }),
        [order, lines]
    );

    const refundTotal = selected.reduce((total, item) => {
        const id = String(typeof item.productId === "object" ? item.productId._id : item.productId);
        return total + item.itemPrice * (lines[id]?.quantity ?? 0);
    }, 0);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setStatus((current) => ({ ...current, submitting: true, error: null }));

        const items = selected.map((item) => {
            const id = String(typeof item.productId === "object" ? item.productId._id : item.productId);
            return { productId: id, quantity: lines[id]!.quantity, reason: lines[id]!.reason as ReturnReason };
        });

        if (items.some((item) => !item.reason)) {
            setStatus((current) => ({
                ...current,
                submitting: false,
                error: "Choose a reason for every item you are returning",
            }));
            return;
        }

        try {
            await api.requestReturn({ orderId, items, comment: comment.trim() || undefined });
            navigate("/account/returns");
        } catch (error) {
            setStatus((current) => ({ ...current, submitting: false, error: getErrorMessage(error) }));
        }
    };

    if (status.loading) return <Loading label={t("loading_order")} />;
    if (status.error && !order) return <ErrorState message={status.error} />;
    if (!order) return null;

    return (
        <main className="max-w-max-width mx-auto px-margin pt-[120px] pb-section-v-rhythm">
            <Link
                className="text-secondary hover:text-primary transition-colors flex items-center gap-2 group mb-stack-lg w-fit"
                to={`/orders/${orderId}`}
            >
                <Icon className="ltr:group-hover:-translate-x-1 rtl:group-hover:translate-x-1 transition-transform" name="arrow_back" />
                
                {t("back_to_order")}
            </Link>

            <header className="mb-stack-lg">
                <h1 className="font-display-lg text-display-lg text-primary mb-stack-sm uppercase">
                    
                    {t("request_return")}
                </h1>
                <p className="font-body-main text-body-main text-secondary max-w-2xl">
                    
                    {t("order_2")}{String(order._id).slice(-8).toUpperCase()}{t("choose_the_items_you_want_to_return_and_give_a_r")}
                </p>
            </header>

            <div className="flex flex-col lg:flex-row gap-gutter">
                <div className="w-full lg:w-8/12">
                    <form id="return-form" onSubmit={submit}>
                        <div className="border-t border-outline-variant">
                            {(order.products ?? []).map((item) => {
                                const product =
                                    typeof item.productId === "object"
                                        ? (item.productId as Product)
                                        : undefined;
                                const id = String(product?._id ?? item.productId);
                                const line = lines[id];
                                if (!line) return null;

                                const maxQuantity = item.quantity;

                                return (
                                    <div
                                        className="py-stack-lg border-b border-outline-variant flex flex-col sm:flex-row gap-6"
                                        key={id}
                                    >
                                        <div className="flex items-start pt-2">
                                            <input
                                                checked={line.selected}
                                                className="w-5 h-5 border-outline-variant cursor-pointer accent-[var(--c-primary)]"
                                                onChange={(event) =>
                                                    update(id, { selected: event.target.checked })
                                                }
                                                type="checkbox"
                                            />
                                        </div>

                                        <div
                                            className={`w-24 sm:w-32 aspect-[4/5] bg-surface-container flex-shrink-0 overflow-hidden border border-outline-variant transition-all duration-300 ${
                                                line.selected ? "" : "opacity-50 grayscale"
                                            }`}
                                        >
                                            <img
                                                alt={item.name}
                                                className="w-full h-full object-cover"
                                                src={productImage(product)}
                                            />
                                        </div>

                                        <div
                                            className={`flex-1 flex flex-col justify-between transition-all duration-300 ${
                                                line.selected ? "" : "opacity-50 grayscale pointer-events-none"
                                            }`}
                                        >
                                            <div>
                                                <div className="flex justify-between items-start mb-1 gap-4">
                                                    <h3 className="font-button-text text-button-text text-primary uppercase">
                                                        {item.name}
                                                    </h3>
                                                    <span className="font-button-text text-button-text text-primary whitespace-nowrap">
                                                        {formatPrice(item.itemPrice)}
                                                    </span>
                                                </div>
                                                <p className="font-label-micro text-label-micro text-secondary mb-4 uppercase">
                                                    
                                                    {t("qty_ordered")} {maxQuantity}
                                                </p>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-auto">
                                                <div>
                                                    <label className="font-label-micro text-label-micro text-secondary block mb-2 uppercase">
                                                        
                                                        {t("reason_for_return")}
                                                    </label>
                                                    <select
                                                        className="w-full h-12 bg-transparent border border-outline-variant px-3 text-primary font-body-main focus:outline-none focus:border-primary"
                                                        onChange={(event) =>
                                                            update(id, {
                                                                reason: event.target.value as ReturnReason,
                                                            })
                                                        }
                                                        value={line.reason}
                                                    >
                                                        <option value="">{t("select_a_reason")}</option>
                                                        {REASONS.map((reason) => (
                                                            <option key={reason.value} value={reason.value}>
                                                                {t(reason.label)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="font-label-micro text-label-micro text-secondary block mb-2 uppercase">
                                                        
                                                        {t("return_qty")}
                                                    </label>
                                                    <div
                                                        className={`flex items-center h-12 border border-outline-variant overflow-hidden ${
                                                            maxQuantity === 1 ? "opacity-50" : ""
                                                        }`}
                                                    >
                                                        <button
                                                            className="w-12 h-full flex items-center justify-center hover:bg-surface-container transition-colors disabled:cursor-not-allowed"
                                                            disabled={line.quantity <= 1}
                                                            onClick={() =>
                                                                update(id, { quantity: line.quantity - 1 })
                                                            }
                                                            type="button"
                                                        >
                                                            <Icon className="!text-[18px]" name="remove" />
                                                        </button>
                                                        <span className="flex-1 text-center font-body-main">
                                                            {line.quantity}
                                                        </span>
                                                        <button
                                                            className="w-12 h-full flex items-center justify-center hover:bg-surface-container transition-colors disabled:cursor-not-allowed"
                                                            disabled={line.quantity >= maxQuantity}
                                                            onClick={() =>
                                                                update(id, { quantity: line.quantity + 1 })
                                                            }
                                                            type="button"
                                                        >
                                                            <Icon className="!text-[18px]" name="add" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="mt-stack-lg">
                            <label className="font-label-micro text-label-micro text-secondary block mb-2 uppercase">
                                
                                {t("additional_comments_optional")}
                            </label>
                            <textarea
                                className="w-full bg-transparent border border-outline-variant p-4 font-body-main focus:outline-none focus:border-primary resize-none"
                                maxLength={500}
                                onChange={(event) => setComment(event.target.value)}
                                placeholder={t("anything_else_we_should_know_about_this_return")}
                                rows={4}
                                value={comment}
                            />
                        </div>
                    </form>
                </div>

                <aside className="w-full lg:w-4/12">
                    <div className="sticky top-[120px] bg-surface-container-lowest border border-outline-variant p-6 md:p-8">
                        <h2 className="font-display-md text-[24px] text-primary mb-6 uppercase border-b border-outline-variant pb-4">
                            
                            {t("summary")}
                        </h2>

                        <div className="flex justify-between items-center mb-4">
                            <span className="font-body-main text-secondary">{t("items_selected")}</span>
                            <span className="font-body-main text-primary">{selected.length}</span>
                        </div>

                        <div className="flex justify-between items-baseline pt-4 border-t border-outline-variant mb-stack-lg">
                            <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                
                                {t("estimated_refund")}
                            </span>
                            <span className="font-display-md text-display-md text-primary">
                                {formatPrice(refundTotal)}
                            </span>
                        </div>

                        {status.error && (
                            <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container mb-stack-md">
                                {status.error}
                            </p>
                        )}

                        <button
                            className="w-full bg-primary text-on-primary py-4 font-button-text text-button-text uppercase tracking-widest hover:opacity-90 transition-opacity disabled:opacity-40"
                            disabled={selected.length === 0 || status.submitting}
                            form="return-form"
                            type="submit"
                        >
                            {status.submitting ? "Submitting…" : "Submit request"}
                        </button>

                        <p className="font-label-micro text-label-micro text-secondary mt-stack-md leading-relaxed">
                            
                            {t("nothing_is_refunded_until_the_items_arrive_back")}
                        </p>
                    </div>
                </aside>
            </div>
        </main>
    );
}
