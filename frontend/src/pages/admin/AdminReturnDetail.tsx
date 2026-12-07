import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatDate, formatPrice } from "../../lib/format";
import type { ReturnRequest, ReturnStatus } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { adminInputClass } from "../../components/admin/AdminField";
import { useT } from "../../context/LocaleContext";

const STEPS: ReturnStatus[] = ["requested", "approved", "received", "inspected", "refunded"];

const REASON_LABEL: Record<string, string> = {
    damaged: "Damaged",
    wrong_item: "Wrong item",
    not_as_described: "Not as described",
    changed_mind: "Changed mind",
    arrived_late: "Arrived late",
    other: "Other",
};

type Disposition = "restock" | "damaged";

export default function AdminReturnDetail() {
    const t = useT();
    const { returnId = "" } = useParams<{ returnId: string }>();

    const [request, setRequest] = useState<ReturnRequest | null>(null);
    const [state, setState] = useState({ loading: true, busy: false, error: null as string | null });

    const [note, setNote] = useState("");
    const [dispositions, setDispositions] = useState<Record<string, Disposition>>({});
    const [reference, setReference] = useState("");

    const load = () =>
        adminApi
            .returns({ limit: 100 })
            .then((result) => {
                const found = result.items.find((entry) => entry._id === returnId) ?? null;
                setRequest(found);
                if (found) {
                    setDispositions(
                        Object.fromEntries(
                            found.items.map((item) => [
                                String(
                                    typeof item.productId === "object"
                                        ? item.productId._id
                                        : item.productId
                                ),
                                (item.disposition ?? "restock") as Disposition,
                            ])
                        )
                    );
                }
                setState({ loading: false, busy: false, error: null });
            })
            .catch((error: unknown) =>
                setState({ loading: false, busy: false, error: getErrorMessage(error) })
            );

    useEffect(() => {
        void load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [returnId]);

    const act = async (action: () => Promise<unknown>) => {
        setState((current) => ({ ...current, busy: true, error: null }));
        try {
            await action();
            await load();
        } catch (error) {
            setState((current) => ({ ...current, busy: false, error: getErrorMessage(error) }));
        }
    };

    if (state.loading) return <Loading label={t("loading_return")} />;
    if (state.error && !request) return <ErrorState message={state.error} />;
    if (!request) return <ErrorState message="That return request no longer exists." />;

    const rejected = request.status === "rejected";
    const reached = rejected ? 0 : STEPS.indexOf(request.status);

    const estimatedRefund = request.items.reduce(
        (total, item) => total + item.itemPrice * item.quantity,
        0
    );

    return (
        <div>
            <Link
                className="text-secondary hover:text-primary transition-colors flex items-center gap-2 group mb-stack-lg w-fit"
                to="/admin/returns"
            >
                <Icon className="ltr:group-hover:-translate-x-1 rtl:group-hover:translate-x-1 transition-transform" name="arrow_back" />
                
                {t("returns_queue")}
            </Link>

            <div className="flex flex-wrap justify-between items-end gap-4 mb-stack-lg">
                <div>
                    <h3 className="font-display-md text-display-md text-primary">
                        
                        {t("req")}{request._id.slice(-6).toUpperCase()}
                    </h3>
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-1">
                        {typeof request.user === "object" ? request.user.userName : "—"}  {t("opened_2")}{" "}
                        {formatDate(request.createdAt)}
                    </p>
                </div>
                <Link
                    className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary"
                    to={`/admin/orders/${
                        typeof request.order === "object" ? request.order._id : request.order
                    }`}
                >
                    
                    {t("view_order")}
                </Link>
            </div>

            {/* Status tracker */}
            {rejected ? (
                <div className="bg-surface-container-lowest border border-outline-variant p-6 mb-stack-lg">
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                        
                        {t("rejected")}
                    </p>
                    <p className="font-body-main text-primary">
                        {request.decisionNote ?? "No reason was recorded."}
                    </p>
                </div>
            ) : (
                <section className="bg-surface-container-lowest border border-outline-variant p-8 mb-stack-lg overflow-x-auto">
                    <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-6">
                        
                        {t("return_status")}
                    </h4>
                    <div className="flex items-center justify-between relative min-w-[560px]">
                        <div className="absolute start-0 top-4 w-full h-px bg-outline-variant" />
                        <div
                            className="absolute start-0 top-4 h-px bg-primary transition-all"
                            style={{ width: `${(reached / (STEPS.length - 1)) * 100}%` }}
                        />
                        {STEPS.map((step, index) => {
                            const done = index <= reached;
                            return (
                                <div className="flex flex-col items-center bg-surface-container-lowest px-4 relative" key={step}>
                                    <div
                                        className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 border ${
                                            done
                                                ? "bg-primary text-on-primary border-primary"
                                                : "bg-surface-container-lowest text-secondary border-outline-variant"
                                        }`}
                                    >
                                        <Icon className="!text-[16px]" name={done ? "check" : "circle"} />
                                    </div>
                                    <span
                                        className={`font-label-micro text-label-micro uppercase tracking-widest ${
                                            index === reached ? "text-primary font-medium" : "text-secondary"
                                        }`}
                                    >
                                        {step}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter">
                {/* Items */}
                <section className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant overflow-hidden h-fit">
                    <div className="p-6 border-b border-outline-variant bg-surface-container-low">
                        <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                            
                            {t("returned_items")}{request.items.length})
                        </h4>
                    </div>

                    {request.items.map((item, index) => (
                        <div
                            className="p-6 border-b border-outline-variant last:border-0 flex flex-wrap justify-between gap-4"
                            key={index}
                        >
                            <div>
                                <p className="font-medium text-primary mb-1">{item.name}</p>
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                    {REASON_LABEL[item.reason] ?? item.reason}  {t("qty_3")} {item.quantity}
                                    {item.disposition ? ` · ${item.disposition}` : ""}
                                </p>
                            </div>
                            <p className="font-medium text-primary">
                                {formatPrice(item.itemPrice * item.quantity)}
                            </p>
                        </div>
                    ))}

                    {request.comment && (
                        <div className="p-6 border-t border-outline-variant bg-surface-container-low">
                            <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                                
                                {t("customer_comment")}
                            </p>
                            <p className="font-body-main text-primary">{request.comment}</p>
                        </div>
                    )}
                </section>

                {/* Actions — the panel shown depends entirely on the current status */}
                <aside className="space-y-6">
                    {state.error && (
                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                            {state.error}
                        </p>
                    )}

                    {request.status === "requested" && (
                        <section className="bg-surface-container-lowest border border-outline-variant p-6">
                            <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-4">
                                
                                {t("decision")}
                            </h4>
                            <textarea
                                className="w-full border border-outline-variant p-3 bg-transparent font-body-main text-body-main focus:outline-none focus:border-primary resize-none mb-4"
                                onChange={(event) => setNote(event.target.value)}
                                placeholder={t("note_for_the_customer_optional_on_approval_expec")}
                                rows={3}
                                value={note}
                            />
                            <div className="flex gap-3">
                                <button
                                    className="flex-1 py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest hover:opacity-90 disabled:opacity-40"
                                    disabled={state.busy}
                                    onClick={() =>
                                        act(() =>
                                            adminApi.decideReturn(request._id, {
                                                approved: true,
                                                note: note.trim() || undefined,
                                            })
                                        )
                                    }
                                    type="button"
                                >
                                    
                                    {t("approve")}
                                </button>
                                <button
                                    className="flex-1 py-3 border border-outline-variant text-primary font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container disabled:opacity-40"
                                    disabled={state.busy}
                                    onClick={() =>
                                        act(() =>
                                            adminApi.decideReturn(request._id, {
                                                approved: false,
                                                note: note.trim() || undefined,
                                            })
                                        )
                                    }
                                    type="button"
                                >
                                    
                                    {t("reject")}
                                </button>
                            </div>
                        </section>
                    )}

                    {request.status === "approved" && (
                        <section className="bg-surface-container-lowest border border-outline-variant p-6">
                            <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-4">
                                
                                {t("receipt")}
                            </h4>
                            <p className="font-body-main text-secondary mb-4">
                                
                                {t("mark_the_parcel_as_received_once_it_physically_a")}
                            </p>
                            <button
                                className="w-full py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest hover:opacity-90 disabled:opacity-40"
                                disabled={state.busy}
                                onClick={() => act(() => adminApi.receiveReturn(request._id))}
                                type="button"
                            >
                                
                                {t("mark_received")}
                            </button>
                        </section>
                    )}

                    {request.status === "received" && (
                        <section className="bg-surface-container-lowest border border-outline-variant p-6">
                            <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-4 flex items-center gap-2">
                                <Icon className="!text-[18px]" name="fact_check" />  {t("inspection")}
                            </h4>

                            <div className="space-y-4 mb-6">
                                {request.items.map((item, index) => {
                                    const productId = String(
                                        typeof item.productId === "object"
                                            ? item.productId._id
                                            : item.productId
                                    );
                                    const choice = dispositions[productId] ?? "restock";

                                    return (
                                        <div
                                            className="pb-4 border-b border-outline-variant last:border-0 last:pb-0"
                                            key={index}
                                        >
                                            <p className="text-sm font-medium truncate mb-2">{item.name}</p>
                                            <div className="flex gap-2">
                                                {(["restock", "damaged"] as Disposition[]).map((option) => (
                                                    <button
                                                        className={`flex-1 py-2 font-button-text text-[12px] uppercase tracking-widest ${
                                                            choice === option
                                                                ? "bg-primary text-on-primary"
                                                                : "border border-outline-variant text-secondary hover:bg-surface-container"
                                                        }`}
                                                        key={option}
                                                        onClick={() =>
                                                            setDispositions((current) => ({
                                                                ...current,
                                                                [productId]: option,
                                                            }))
                                                        }
                                                        type="button"
                                                    >
                                                        {option}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <p className="text-[12px] text-secondary leading-relaxed mb-4">
                                
                                {t("only_items_marked_restock_return_to_sellable_sto")}
                            </p>

                            <button
                                className="w-full py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest hover:opacity-90 disabled:opacity-40"
                                disabled={state.busy}
                                onClick={() =>
                                    act(() =>
                                        adminApi.inspectReturn(
                                            request._id,
                                            Object.entries(dispositions).map(([productId, disposition]) => ({
                                                productId,
                                                disposition,
                                            }))
                                        )
                                    )
                                }
                                type="button"
                            >
                                
                                {t("record_inspection")}
                            </button>
                        </section>
                    )}

                    {request.status === "inspected" && (
                        <section className="bg-surface-container-lowest border border-outline-variant p-6">
                            <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-4 flex items-center gap-2">
                                <Icon className="!text-[18px]" name="payments" />  {t("refund")}
                            </h4>

                            <div className="flex justify-between items-baseline pb-4 mb-4 border-b border-outline-variant">
                                <span className="font-body-main text-secondary">{t("amount")}</span>
                                <span className="font-display-md text-[24px] text-primary">
                                    {formatPrice(request.refundAmount ?? estimatedRefund)}
                                </span>
                            </div>

                            <label className="block mb-4">
                                <span className="block font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                                    
                                    {t("provider_reference")}
                                </span>
                                <input
                                    className={adminInputClass}
                                    onChange={(event) => setReference(event.target.value)}
                                    placeholder={t("re_1nxxxxxx")}
                                    value={reference}
                                />
                            </label>

                            <button
                                className="w-full py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest hover:opacity-90 disabled:opacity-40"
                                disabled={state.busy}
                                onClick={() =>
                                    act(() =>
                                        adminApi.refundReturn(request._id, {
                                            reference: reference.trim() || undefined,
                                        })
                                    )
                                }
                                type="button"
                            >
                                
                                {t("issue_refund")}
                            </button>
                        </section>
                    )}

                    {request.status === "refunded" && (
                        <section className="bg-surface-container-lowest border border-outline-variant p-6">
                            <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                                
                                {t("refunded")}
                            </h4>
                            <p className="font-display-md text-[24px] text-primary mb-2">
                                {formatPrice(request.refundAmount ?? 0)}
                            </p>
                            {request.refundedAt && (
                                <p className="font-body-main text-secondary">
                                    {formatDate(request.refundedAt)}
                                </p>
                            )}
                            {request.refundReference && (
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-2">
                                    {request.refundReference}
                                </p>
                            )}
                        </section>
                    )}
                </aside>
            </div>
        </div>
    );
}
