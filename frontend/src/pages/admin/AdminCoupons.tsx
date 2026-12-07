import type { FormEvent } from "react";
import type { Coupon } from "../../types/models";
import { getErrorMessage } from "../../lib/errors";
import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

interface CouponDraft {
    code: string | null;
    discount: string | number;
    expiredAt: string;
}

const emptyDraft: CouponDraft = { code: null, discount: "", expiredAt: "" };

export default function AdminCoupons() {
    const t = useT();
    const [coupons, setCoupons] = useState<Coupon[]>([]);
    const [status, setStatus] = useState<{ loading: boolean; error: string | null; saving: boolean }>({
        loading: true,
        error: null,
        saving: false,
    });
    const [draft, setDraft] = useState<CouponDraft | null>(null);

    const load = () => {
        setStatus((current) => ({ ...current, loading: true }));
        adminApi
            .coupons()
            .then((items) => {
                setCoupons(items);
                setStatus({ loading: false, error: null, saving: false });
            })
            .catch((error: unknown) =>
                setStatus({ loading: false, error: getErrorMessage(error), saving: false })
            );
    };

    useEffect(load, []);

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setStatus((current) => ({ ...current, saving: true, error: null }));

        const body = { discount: Number(draft!.discount), expiredAt: draft!.expiredAt };

        try {
            // the API generates the code itself, so creating never takes one
            if (draft!.code) await adminApi.updateCoupon(draft!.code, body);
            else await adminApi.createCoupon(body);

            setDraft(null);
            load();
        } catch (error) {
            setStatus((current) => ({ ...current, saving: false, error: getErrorMessage(error) }));
        }
    };

    const remove = async (coupon: Coupon) => {
        if (!window.confirm(`Delete coupon ${coupon.name}?`)) return;

        try {
            await adminApi.deleteCoupon(coupon.name);
            load();
        } catch (error) {
            setStatus((current) => ({ ...current, error: getErrorMessage(error) }));
        }
    };

    return (
        <div className="max-w-max-width mx-auto">
            <div className="flex justify-between items-end mb-stack-lg">
                <div>
                    <h3 className="font-display-md text-display-md text-primary">{t("promotion_codes")}</h3>
                    <p className="text-body-main text-secondary mt-1">
                        
                        {t("manage_active_discounts_and_seasonal_offer_campa")}
                    </p>
                </div>
                <button
                    className="bg-primary text-on-primary px-6 py-3 font-button-text flex items-center gap-2 hover:opacity-90 transition-opacity"
                    onClick={() => setDraft(emptyDraft)}
                    type="button"
                >
                    <Icon className="!text-[18px]" name="add" />
                    
                    {t("create_coupon")}
                </button>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant overflow-hidden">
                {status.loading && <Loading label={t("loading_coupons")} />}
                {status.error && !draft && <ErrorState message={status.error} />}

                {!status.loading && (
                    <table className="w-full text-start border-collapse">
                        <thead>
                            <tr className="bg-surface-container-lowest border-b border-outline-variant">
                                {["Code", "Discount", "Expiry Date", "Status"].map((header) => (
                                    <th
                                        className="px-6 py-4 text-label-micro text-secondary uppercase tracking-wider"
                                        key={header}
                                    >
                                        {header}
                                    </th>
                                ))}
                                <th className="px-6 py-4 text-label-micro text-secondary uppercase tracking-wider text-end">
                                    
                                    {t("actions")}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant">
                            {coupons.length === 0 && (
                                <tr>
                                    <td className="px-6 py-8 text-secondary font-label-micro uppercase tracking-widest" colSpan={5}>
                                        
                                        {t("no_coupons_yet")}
                                    </td>
                                </tr>
                            )}

                            {coupons.map((coupon) => {
                                const active = (coupon.expiredAt ?? 0) > Date.now();

                                return (
                                    <tr className="hover:bg-surface-container-lowest transition-colors" key={coupon._id}>
                                        <td className="px-6 py-4">
                                            <span className="font-mono text-sm font-semibold tracking-tight bg-surface-container px-2 py-1">
                                                {coupon.name}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 font-body-main font-medium">{coupon.discount}{t("off")}</td>
                                        <td className="px-6 py-4 text-body-main text-secondary">
                                            {coupon.expiredAt ? formatDate(coupon.expiredAt) : "—"}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span
                                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                                    active
                                                        ? "bg-surface-container-high text-primary border-outline-variant"
                                                        : "bg-error-container text-on-error-container border-error-container"
                                                }`}
                                            >
                                                {active ? "Active" : "Expired"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-end">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    className="p-2 hover:bg-surface-container rounded-full transition-colors"
                                                    onClick={() =>
                                                        setDraft({
                                                            code: coupon.name,
                                                            discount: coupon.discount,
                                                            expiredAt: new Date(coupon.expiredAt ?? Date.now())
                                                                .toISOString()
                                                                .slice(0, 10),
                                                        })
                                                    }
                                                    title={t("edit")}
                                                    type="button"
                                                >
                                                    <Icon className="text-secondary" name="edit" />
                                                </button>
                                                <button
                                                    className="p-2 hover:bg-error-container hover:text-error rounded-full transition-colors"
                                                    onClick={() => remove(coupon)}
                                                    title={t("delete")}
                                                    type="button"
                                                >
                                                    <Icon name="delete" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Slide-over */}
            {draft && (
                <>
                    <div
                        className="fixed inset-0 bg-[var(--c-inverse-surface)]/20 z-[60]"
                        onClick={() => setDraft(null)}
                        role="presentation"
                    />
                    <div className="fixed end-0 top-0 h-full w-full max-w-md bg-surface-container-lowest border-s border-outline-variant z-[70] flex flex-col">
                        <div className="p-8 border-b border-outline-variant flex justify-between items-center">
                            <div>
                                <h4 className="font-display-md text-[24px] text-primary">
                                    {draft.code ? "Edit Coupon" : "Create Coupon"}
                                </h4>
                                <p className="text-body-main text-secondary mt-1">
                                    {draft.code ? draft.code : "Add a new promotion to the catalog"}
                                </p>
                            </div>
                            <button
                                className="text-secondary hover:text-primary"
                                onClick={() => setDraft(null)}
                                type="button"
                            >
                                <Icon name="close" />
                            </button>
                        </div>

                        <form className="flex-1 p-8 space-y-6 overflow-y-auto" id="coupon-form" onSubmit={save}>
                            {!draft.code && (
                                <div className="flex items-start gap-3 p-4 bg-surface-container-low">
                                    <Icon className="text-secondary !text-[18px]" name="info" />
                                    <p className="text-[12px] text-secondary leading-relaxed">
                                        
                                        {t("the_code_is_generated_automatically_by_the_serve")}
                                    </p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-label-micro text-secondary uppercase block">{t("discount_value")}</label>
                                <div className="relative">
                                    <input
                                        className="w-full border border-outline-variant px-4 py-3 focus:outline-none focus:border-primary font-body-main"
                                        max={100}
                                        min={1}
                                        onChange={(event) =>
                                            setDraft((current) =>
                                                current ? { ...current, discount: event.target.value } : current
                                            )
                                        }
                                        placeholder="20"
                                        required
                                        type="number"
                                        value={draft.discount}
                                    />
                                    <span className="absolute end-4 top-1/2 -translate-y-1/2 font-bold text-secondary">%</span>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-label-micro text-secondary uppercase block">{t("expiry_date")}</label>
                                <input
                                    className="w-full border border-outline-variant px-4 py-3 focus:outline-none focus:border-primary font-body-main"
                                    min={new Date().toISOString().slice(0, 10)}
                                    onChange={(event) =>
                                        setDraft((current) =>
                                            current ? { ...current, expiredAt: event.target.value } : current
                                        )
                                    }
                                    required
                                    type="date"
                                    value={draft.expiredAt}
                                />
                            </div>

                            {status.error && (
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                                    {status.error}
                                </p>
                            )}
                        </form>

                        <div className="p-8 border-t border-outline-variant bg-surface-container-low flex gap-4">
                            <button
                                className="flex-1 border border-outline-variant py-3 font-button-text text-button-text bg-surface-container-lowest hover:bg-surface-container transition-colors"
                                onClick={() => setDraft(null)}
                                type="button"
                            >
                                
                                {t("cancel")}
                            </button>
                            <button
                                className="flex-1 bg-primary text-on-primary py-3 font-button-text text-button-text hover:opacity-90 transition-opacity disabled:opacity-50"
                                disabled={status.saving}
                                form="coupon-form"
                                type="submit"
                            >
                                {status.saving ? "Saving…" : draft.code ? "Save" : "Create"}
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
