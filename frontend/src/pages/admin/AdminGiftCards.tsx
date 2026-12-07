import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatDate, formatPrice } from "../../lib/format";
import type { GiftCard } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import SlideOver from "../../components/admin/SlideOver";
import AdminField, { adminInputClass } from "../../components/admin/AdminField";
import { useT } from "../../context/LocaleContext";

interface IssueDraft {
    amount: string;
    issuedTo: string;
    expiresAt: string;
}

export default function AdminGiftCards() {
    const t = useT();
    const [cards, setCards] = useState<GiftCard[]>([]);
    const [state, setState] = useState({ loading: true, saving: false, error: null as string | null });
    const [draft, setDraft] = useState<IssueDraft | null>(null);

    /**
     * The plaintext code exists only in the issue response — the server stores a
     * hash. Once this is dismissed it cannot be recovered, so the reveal is a
     * deliberate blocking step rather than a toast.
     */
    const [revealed, setRevealed] = useState<{ code: string; amount: number } | null>(null);
    const [copied, setCopied] = useState(false);

    const load = () =>
        adminApi
            .giftCards({ limit: 100 })
            .then((result) => {
                setCards(result.items);
                setState({ loading: false, saving: false, error: null });
            })
            .catch((error: unknown) =>
                setState({ loading: false, saving: false, error: getErrorMessage(error) })
            );

    useEffect(() => {
        void load();
    }, []);

    const issue = async (event: FormEvent) => {
        event.preventDefault();
        if (!draft) return;

        setState((current) => ({ ...current, saving: true, error: null }));
        try {
            const response = await adminApi.issueGiftCard({
                amount: Number(draft.amount) || 0,
                issuedTo: draft.issuedTo.trim() || undefined,
                expiresAt: draft.expiresAt || undefined,
            });

            setDraft(null);
            setCopied(false);
            setRevealed({
                code: response.code,
                amount: response.data?.amount ?? (Number(draft.amount) || 0),
            });
            await load();
        } catch (error) {
            setState((current) => ({ ...current, saving: false, error: getErrorMessage(error) }));
        }
    };

    const copy = async () => {
        if (!revealed) return;
        try {
            await navigator.clipboard.writeText(revealed.code);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };

    if (state.loading) return <Loading label={t("loading_gift_cards")} />;
    if (state.error && cards.length === 0) return <ErrorState message={state.error} />;

    return (
        <div>
            <div className="flex flex-wrap justify-between items-end gap-4 mb-stack-lg">
                <h3 className="font-display-md text-display-md text-primary">{t("gift_cards")}</h3>
                <button
                    className="px-4 py-2 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest hover:opacity-90 transition-opacity"
                    onClick={() => setDraft({ amount: "", issuedTo: "", expiresAt: "" })}
                    type="button"
                >
                    
                    {t("issue_gift_card")}
                </button>
            </div>

            {state.error && (
                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container mb-stack-md">
                    {state.error}
                </p>
            )}

            <div className="border border-outline-variant overflow-x-auto bg-surface-container-lowest">
                <table className="w-full text-start border-collapse min-w-[760px]">
                    <thead>
                        <tr className="bg-surface-container-low border-b border-outline-variant">
                            {["Code", "Initial", "Balance", "Recipient", "Expiry", "Status", ""].map(
                                (heading) => (
                                    <th
                                        className="px-6 py-4 font-label-micro text-label-micro uppercase tracking-widest text-secondary font-normal"
                                        key={heading}
                                    >
                                        {heading}
                                    </th>
                                )
                            )}
                        </tr>
                    </thead>
                    <tbody className="font-body-main">
                        {cards.length === 0 ? (
                            <tr>
                                <td className="px-6 py-6 text-secondary" colSpan={7}>
                                    
                                    {t("no_gift_cards_issued_yet")}
                                </td>
                            </tr>
                        ) : (
                            cards.map((card) => (
                                <tr
                                    className="border-b border-outline-variant last:border-0 hover:bg-surface-container-low transition-colors"
                                    key={card._id}
                                >
                                    <td className="px-6 py-5 text-primary tracking-widest">
                                        ···· {card.last4}
                                    </td>
                                    <td className="px-6 py-5 text-secondary">
                                        {formatPrice(card.initialAmount)}
                                    </td>
                                    <td className="px-6 py-5 text-primary font-medium">
                                        {formatPrice(card.balance)}
                                    </td>
                                    <td className="px-6 py-5 text-secondary">
                                        {typeof card.issuedTo === "object"
                                            ? card.issuedTo.email
                                            : (card.issuedTo ?? "—")}
                                    </td>
                                    <td className="px-6 py-5 text-secondary">
                                        {card.expiresAt ? formatDate(card.expiresAt) : "—"}
                                    </td>
                                    <td className="px-6 py-5">
                                        <span
                                            className={`inline-flex px-2 py-1 border font-label-micro text-label-micro uppercase tracking-widest ${
                                                card.isActive
                                                    ? "border-primary text-primary"
                                                    : "border-outline-variant text-secondary"
                                            }`}
                                        >
                                            {card.isActive ? "Active" : "Void"}
                                        </span>
                                    </td>
                                    <td className="px-6 py-5 text-end">
                                        {card.isActive && (
                                            <button
                                                className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary"
                                                onClick={() =>
                                                    adminApi
                                                        .deactivateGiftCard(card._id)
                                                        .then(load)
                                                        .catch((error: unknown) =>
                                                            setState((current) => ({
                                                                ...current,
                                                                error: getErrorMessage(error),
                                                            }))
                                                        )
                                                }
                                                type="button"
                                            >
                                                
                                                {t("deactivate")}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {draft && (
                <SlideOver
                    footer={
                        <>
                            <button
                                className="flex-1 py-3 border border-outline-variant font-button-text text-button-text uppercase tracking-widest"
                                onClick={() => setDraft(null)}
                                type="button"
                            >
                                
                                {t("cancel")}
                            </button>
                            <button
                                className="flex-1 py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest disabled:opacity-40"
                                disabled={state.saving}
                                form="giftcard-form"
                                type="submit"
                            >
                                
                                {t("generate_code")}
                            </button>
                        </>
                    }
                    onClose={() => setDraft(null)}
                    subtitle="The code is shown once and cannot be retrieved later"
                    title={t("issue_gift_card")}
                >
                    <form className="space-y-6" id="giftcard-form" onSubmit={issue}>
                        <AdminField label={t("amount_minor_units")}>
                            <input
                                className={adminInputClass}
                                min={1}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current!, amount: event.target.value }))
                                }
                                required
                                type="number"
                                value={draft.amount}
                            />
                        </AdminField>

                        <AdminField
                            hint="Leave blank to issue an unassigned card."
                            label={t("recipient_e_mail_optional")}
                        >
                            <input
                                className={adminInputClass}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current!, issuedTo: event.target.value }))
                                }
                                type="email"
                                value={draft.issuedTo}
                            />
                        </AdminField>

                        <AdminField label={t("expiry_optional")}>
                            <input
                                className={adminInputClass}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current!, expiresAt: event.target.value }))
                                }
                                type="date"
                                value={draft.expiresAt}
                            />
                        </AdminField>
                    </form>
                </SlideOver>
            )}

            {/* One-time reveal — the only moment the plaintext code exists. */}
            {revealed && (
                <>
                    <div className="fixed inset-0 bg-[var(--c-inverse-surface)]/40 z-[80]" role="presentation" />
                    <div className="fixed inset-0 z-[90] flex items-center justify-center p-6">
                        <div className="bg-surface-container-lowest border border-outline-variant max-w-lg w-full p-8">
                            <h4 className="font-display-md text-[24px] text-primary mb-2">
                                
                                {t("gift_card_issued")}
                            </h4>
                            <p className="font-body-main text-secondary mb-stack-lg">
                                {formatPrice(revealed.amount)}  {t("copy_this_code_now")}
                            </p>

                            <div className="border border-outline-variant p-6 mb-stack-md bg-surface-container-low">
                                <p className="font-display-md text-[28px] text-primary tracking-[0.2em] break-all text-center">
                                    {revealed.code}
                                </p>
                            </div>

                            <div className="flex items-start gap-3 p-4 border border-outline-variant mb-stack-lg">
                                <Icon className="text-secondary !text-[18px]" name="warning" />
                                <p className="text-[12px] text-secondary leading-relaxed">
                                    
                                    {t("only_a_hash_of_this_code_is_stored_once_you_clos")}
                                </p>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    className="flex-1 py-3 border border-outline-variant font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container"
                                    onClick={copy}
                                    type="button"
                                >
                                    {copied ? "Copied" : "Copy code"}
                                </button>
                                <button
                                    className="flex-1 py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest hover:opacity-90"
                                    onClick={() => setRevealed(null)}
                                    type="button"
                                >
                                    
                                    {t("done")}
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
