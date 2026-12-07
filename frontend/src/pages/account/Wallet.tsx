import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatDate, formatPrice } from "../../lib/format";
import type { WalletTransaction } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import { useT } from "../../context/LocaleContext";

const REASON_LABEL: Record<WalletTransaction["reason"], string> = {
    refund: "Refund",
    gift_card: "Gift card",
    purchase: "Purchase",
    manual_credit: "Manual credit",
    manual_debit: "Manual debit",
};

export default function Wallet() {
    const t = useT();
    const [items, setItems] = useState<WalletTransaction[]>([]);
    const [balance, setBalance] = useState(0);
    const [code, setCode] = useState("");
    const [redeem, setRedeem] = useState({ busy: false, message: "", error: "" });
    const [state, setState] = useState({ loading: true, error: null as string | null });

    const load = () =>
        api
            .wallet({ limit: 50 })
            .then((result) => {
                setItems(result.items);
                setBalance(result.balance);
                setState({ loading: false, error: null });
            })
            .catch((error) => setState({ loading: false, error: getErrorMessage(error) }));

    useEffect(() => {
        void load();
    }, []);

    const applyGiftCard = async (event: FormEvent) => {
        event.preventDefault();
        if (!code.trim()) return;

        setRedeem({ busy: true, message: "", error: "" });
        try {
            const response = await api.redeemGiftCard(code.trim());
            const amount = response.data?.amount ?? 0;
            setRedeem({ busy: false, message: `${formatPrice(amount)} added to your balance.`, error: "" });
            setCode("");
            await load();
        } catch (error) {
            setRedeem({ busy: false, message: "", error: getErrorMessage(error) });
        }
    };

    if (state.loading) return <Loading label={t("loading_wallet")} />;
    if (state.error) return <ErrorState message={state.error} />;

    return (
        <section className="flex flex-col gap-section-v-rhythm">
            <div className="border-b border-outline-variant pb-stack-lg">
                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                    
                    {t("store_credit")}
                </p>
                <p className="font-display-lg text-display-lg text-primary">{formatPrice(balance)}</p>
            </div>

            <form
                className="bg-surface-container-lowest border border-outline-variant p-6 md:p-8 flex flex-col md:flex-row gap-stack-md md:items-end"
                onSubmit={applyGiftCard}
            >
                <div className="flex-grow flex flex-col gap-2">
                    <label
                        className="font-label-micro text-label-micro uppercase tracking-widest text-secondary"
                        htmlFor="gift-card"
                    >
                        
                        {t("redeem_gift_card")}
                    </label>
                    <input
                        className="w-full border border-outline-variant px-4 py-3 bg-transparent font-body-main tracking-widest uppercase focus:outline-none focus:border-primary"
                        id="gift-card"
                        onChange={(event) => setCode(event.target.value)}
                        placeholder={t("xxxx_xxxx_xxxx_xxxx")}
                        value={code}
                    />
                </div>
                <button
                    className="bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest px-8 py-3 hover:opacity-90 transition-opacity disabled:opacity-40 h-[50px]"
                    disabled={redeem.busy || !code.trim()}
                    type="submit"
                >
                    {redeem.busy ? "Applying…" : "Apply"}
                </button>
            </form>

            {(redeem.message || redeem.error) && (
                <p
                    className={`font-label-micro text-label-micro uppercase tracking-widest ${
                        redeem.error ? "text-on-error-container" : "text-primary"
                    }`}
                >
                    {redeem.error || redeem.message}
                </p>
            )}

            <div>
                <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                    
                    {t("transaction_history")}
                </h3>

                {items.length === 0 ? (
                    <p className="font-body-main text-secondary py-stack-lg border-t border-outline-variant">
                        
                        {t("no_transactions_yet")}
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-start border-collapse min-w-[520px]">
                            <thead>
                                <tr className="border-b border-outline-variant">
                                    {["Date", "Reason", "Order", "Amount"].map((heading, index) => (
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
                                        {/* Sign and weight carry the direction; no colour. */}
                                        <td
                                            className={`py-5 text-end whitespace-nowrap ${
                                                entry.amount > 0 ? "font-medium" : "text-secondary"
                                            }`}
                                        >
                                            {entry.amount > 0 ? "+" : "−"}
                                            {formatPrice(Math.abs(entry.amount))}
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
