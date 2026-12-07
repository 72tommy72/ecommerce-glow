import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatDate, formatPrice } from "../../lib/format";
import type { ReturnRequest, ReturnStatus } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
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

export default function ReturnDetail() {
    const t = useT();
    const { returnId = "" } = useParams<{ returnId: string }>();
    const [request, setRequest] = useState<ReturnRequest | null>(null);
    const [state, setState] = useState({ loading: true, error: null as string | null });

    useEffect(() => {
        api.returnRequest(returnId)
            .then((result) => {
                setRequest(result ?? null);
                setState({ loading: false, error: null });
            })
            .catch((error) => setState({ loading: false, error: getErrorMessage(error) }));
    }, [returnId]);

    if (state.loading) return <Loading label={t("loading_return")} />;
    if (state.error) return <ErrorState message={state.error} />;
    if (!request) return null;

    const rejected = request.status === "rejected";
    const reached = rejected ? 0 : STEPS.indexOf(request.status);

    return (
        <section>
            <Link
                className="text-secondary hover:text-primary transition-colors flex items-center gap-2 group mb-stack-lg w-fit"
                to="/account/returns"
            >
                <Icon className="ltr:group-hover:-translate-x-1 rtl:group-hover:translate-x-1 transition-transform" name="arrow_back" />
                
                {t("all_returns")}
            </Link>

            <div className="flex flex-wrap justify-between items-end gap-4 mb-stack-lg border-b border-outline-variant pb-4">
                <div>
                    <h2 className="font-display-md text-display-md text-primary">
                        
                        {t("rtn")}{request._id.slice(-6).toUpperCase()}
                    </h2>
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-1">
                        
                        {t("opened")} {formatDate(request.createdAt)}
                    </p>
                </div>
                {request.refundAmount ? (
                    <div className="text-end">
                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                            
                            {t("refund")}
                        </p>
                        <p className="font-display-md text-display-md text-primary">
                            {formatPrice(request.refundAmount)}
                        </p>
                    </div>
                ) : null}
            </div>

            {rejected ? (
                <div className="border border-outline-variant p-6 bg-surface-container-lowest mb-stack-lg">
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                        
                        {t("not_approved")}
                    </p>
                    <p className="font-body-main text-primary">
                        {request.decisionNote ?? "This return request was not approved."}
                    </p>
                </div>
            ) : (
                <div className="border border-outline-variant p-8 bg-surface-container-lowest mb-stack-lg overflow-x-auto">
                    <div className="flex items-center justify-between relative min-w-[520px]">
                        <div className="absolute start-0 top-4 w-full h-px bg-outline-variant" />
                        <div
                            className="absolute start-0 top-4 h-px bg-primary transition-all"
                            style={{ width: `${(reached / (STEPS.length - 1)) * 100}%` }}
                        />
                        {STEPS.map((step, index) => {
                            const done = index <= reached;
                            return (
                                <div
                                    className="flex flex-col items-center bg-surface-container-lowest px-3 relative"
                                    key={step}
                                >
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
                </div>
            )}

            <div className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
                <div className="p-4 border-b border-outline-variant">
                    <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        
                        {t("returned_items")}{request.items.length})
                    </h3>
                </div>
                {request.items.map((item, index) => (
                    <div
                        className="p-6 border-b border-outline-variant last:border-0 flex flex-wrap justify-between gap-4"
                        key={index}
                    >
                        <div>
                            <p className="font-button-text text-button-text text-primary uppercase mb-1">
                                {item.name}
                            </p>
                            <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                {REASON_LABEL[item.reason] ?? item.reason}  {t("qty_3")} {item.quantity}
                                {item.disposition ? ` · ${item.disposition}` : ""}
                            </p>
                        </div>
                        <p className="font-body-main text-primary">
                            {formatPrice(item.itemPrice * item.quantity)}
                        </p>
                    </div>
                ))}
            </div>

            {request.comment && (
                <div className="mt-stack-lg">
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                        
                        {t("your_comment")}
                    </p>
                    <p className="font-body-main text-primary">{request.comment}</p>
                </div>
            )}
        </section>
    );
}
