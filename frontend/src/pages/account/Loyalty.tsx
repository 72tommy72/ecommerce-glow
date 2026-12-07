import { useEffect, useState } from "react";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/format";
import type { LoyaltyTransaction } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import { useT } from "../../context/LocaleContext";

const REASON_LABEL: Record<LoyaltyTransaction["reason"], string> = {
    order_earned: "Earned on order",
    order_reversed: "Reversed",
    redeemed: "Redeemed",
    manual_adjustment: "Adjustment",
    expired: "Expired",
};

export default function Loyalty() {
    const t = useT();
    const [items, setItems] = useState<LoyaltyTransaction[]>([]);
    const [balance, setBalance] = useState(0);
    const [state, setState] = useState({ loading: true, error: null as string | null });

    useEffect(() => {
        api.loyalty({ limit: 50 })
            .then((result) => {
                setItems(result.items);
                setBalance(result.balance);
                setState({ loading: false, error: null });
            })
            .catch((error) => setState({ loading: false, error: getErrorMessage(error) }));
    }, []);

    if (state.loading) return <Loading label={t("loading_points")} />;
    if (state.error) return <ErrorState message={state.error} />;

    return (
        <section className="flex flex-col gap-section-v-rhythm">
            <div className="border-b border-outline-variant pb-stack-lg">
                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                    
                    {t("points_balance")}
                </p>
                <p className="font-display-lg text-display-lg text-primary">
                    {balance.toLocaleString()}
                </p>
                <p className="font-body-main text-secondary mt-stack-sm">
                    
                    {t("points_are_awarded_when_an_order_is_delivered_no")}
                </p>
            </div>

            <div>
                <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                    
                    {t("history")}
                </h3>

                {items.length === 0 ? (
                    <p className="font-body-main text-secondary py-stack-lg border-t border-outline-variant">
                        
                        {t("you_have_not_earned_any_points_yet")}
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-start border-collapse min-w-[520px]">
                            <thead>
                                <tr className="border-b border-outline-variant">
                                    {["Date", "Reason", "Order", "Points"].map((heading, index) => (
                                        <th
                                            className={`py-4 font-label-micro text-label-micro uppercase tracking-widest text-secondary font-normal ${
                                                index === 3 ? "text-end" : ""
                                            }`}
                                            key={heading}
                                        >
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="font-body-main text-primary">
                                {items.map((entry) => (
                                    <tr
                                        className="border-b border-outline-variant hover:bg-surface-container-low transition-colors"
                                        key={entry._id}
                                    >
                                        <td className="py-5 text-secondary whitespace-nowrap">
                                            {formatDate(entry.createdAt)}
                                        </td>
                                        <td className="py-5">{REASON_LABEL[entry.reason]}</td>
                                        <td className="py-5 text-secondary">
                                            {entry.orderId
                                                ? `#${String(entry.orderId).slice(-6).toUpperCase()}`
                                                : "—"}
                                        </td>
                                        <td
                                            className={`py-5 text-end whitespace-nowrap ${
                                                entry.points > 0 ? "font-medium" : "text-secondary"
                                            }`}
                                        >
                                            {entry.points > 0 ? "+" : "−"}
                                            {Math.abs(entry.points).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </section>
    );
}
