import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import type { TaxClass, TaxRate } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import SlideOver from "../../components/admin/SlideOver";
import AdminField, { adminInputClass } from "../../components/admin/AdminField";
import { useT } from "../../context/LocaleContext";

interface RateDraft {
    _id?: string;
    name: string;
    taxClass: string;
    country: string;
    region: string;
    rate: string;
}

interface ClassDraft {
    name: string;
    code: string;
    isDefault: boolean;
}

export default function AdminTax() {
    const t = useT();
    const [classes, setClasses] = useState<TaxClass[]>([]);
    const [rates, setRates] = useState<TaxRate[]>([]);
    const [state, setState] = useState({ loading: true, saving: false, error: null as string | null });

    const [rateDraft, setRateDraft] = useState<RateDraft | null>(null);
    const [classDraft, setClassDraft] = useState<ClassDraft | null>(null);

    const load = () =>
        Promise.all([adminApi.taxClasses(), adminApi.taxRates()])
            .then(([loadedClasses, loadedRates]) => {
                setClasses(loadedClasses);
                setRates(loadedRates);
                setState({ loading: false, saving: false, error: null });
            })
            .catch((error: unknown) =>
                setState({ loading: false, saving: false, error: getErrorMessage(error) })
            );

    useEffect(() => {
        void load();
    }, []);

    const saveRate = async (event: FormEvent) => {
        event.preventDefault();
        if (!rateDraft) return;

        setState((current) => ({ ...current, saving: true, error: null }));
        const body = {
            name: rateDraft.name.trim(),
            taxClass: rateDraft.taxClass,
            country: rateDraft.country.trim().toUpperCase(),
            region: rateDraft.region.trim() || undefined,
            rate: Number(rateDraft.rate) || 0,
        };

        try {
            if (rateDraft._id) await adminApi.updateTaxRate(rateDraft._id, body);
            else await adminApi.createTaxRate(body);
            setRateDraft(null);
            await load();
        } catch (error) {
            setState((current) => ({ ...current, saving: false, error: getErrorMessage(error) }));
        }
    };

    const saveClass = async (event: FormEvent) => {
        event.preventDefault();
        if (!classDraft) return;

        setState((current) => ({ ...current, saving: true, error: null }));
        try {
            await adminApi.createTaxClass({
                name: classDraft.name.trim(),
                code: classDraft.code.trim().toUpperCase(),
                isDefault: classDraft.isDefault,
            });
            setClassDraft(null);
            await load();
        } catch (error) {
            setState((current) => ({ ...current, saving: false, error: getErrorMessage(error) }));
        }
    };

    const remove = (action: () => Promise<unknown>) =>
        action()
            .then(load)
            .catch((error: unknown) =>
                setState((current) => ({ ...current, error: getErrorMessage(error) }))
            );

    if (state.loading) return <Loading label={t("loading_tax")} />;
    if (state.error && classes.length === 0 && rates.length === 0)
        return <ErrorState message={state.error} />;

    const className = (taxClass: TaxRate["taxClass"]) =>
        typeof taxClass === "object"
            ? taxClass.name
            : (classes.find((entry) => entry._id === taxClass)?.name ?? "—");

    return (
        <div className="space-y-section-v-rhythm">
            {state.error && (
                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                    {state.error}
                </p>
            )}

            <section>
                <div className="flex justify-between items-end mb-stack-md">
                    <h3 className="font-display-md text-display-md text-primary">{t("tax_classes")}</h3>
                    <button
                        className="px-4 py-2 border border-outline-variant font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container transition-colors"
                        onClick={() => setClassDraft({ name: "", code: "", isDefault: false })}
                        type="button"
                    >
                        
                        {t("add_class")}
                    </button>
                </div>

                <div className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
                    {classes.length === 0 ? (
                        <p className="p-6 font-body-main text-secondary">{t("no_tax_classes_yet")}</p>
                    ) : (
                        classes.map((taxClass) => (
                            <div
                                className="flex flex-wrap justify-between items-center gap-4 px-6 py-5 border-b border-outline-variant last:border-0"
                                key={taxClass._id}
                            >
                                <div>
                                    <p className="font-medium text-primary flex items-center gap-3">
                                        {taxClass.name}
                                        {taxClass.isDefault && (
                                            <span className="px-2 py-0.5 border border-outline-variant font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                                
                                                {t("default")}
                                            </span>
                                        )}
                                    </p>
                                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-1">
                                        {taxClass.code}
                                    </p>
                                </div>
                                {!taxClass.isDefault && (
                                    <button
                                        className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary"
                                        onClick={() => remove(() => adminApi.deleteTaxClass(taxClass._id))}
                                        type="button"
                                    >
                                        
                                        {t("delete")}
                                    </button>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </section>

            <section>
                <div className="flex justify-between items-end mb-stack-md">
                    <h3 className="font-display-md text-display-md text-primary">{t("tax_rates")}</h3>
                    <button
                        className="px-4 py-2 border border-outline-variant font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container transition-colors disabled:opacity-40"
                        disabled={classes.length === 0}
                        onClick={() =>
                            setRateDraft({
                                name: "",
                                taxClass: classes[0]?._id ?? "",
                                country: "",
                                region: "",
                                rate: "0",
                            })
                        }
                        type="button"
                    >
                        
                        {t("add_rate")}
                    </button>
                </div>

                <div className="border border-outline-variant overflow-x-auto bg-surface-container-lowest">
                    <table className="w-full text-start border-collapse min-w-[760px]">
                        <thead>
                            <tr className="bg-surface-container-low border-b border-outline-variant">
                                {["Name", "Class", "Country", "Region", "Rate", "Status", ""].map(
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
                            {rates.length === 0 ? (
                                <tr>
                                    <td className="px-6 py-6 text-secondary" colSpan={7}>
                                        
                                        {t("no_rates_configured")}
                                    </td>
                                </tr>
                            ) : (
                                rates.map((rate) => (
                                    <tr
                                        className="border-b border-outline-variant last:border-0 hover:bg-surface-container-low transition-colors"
                                        key={rate._id}
                                    >
                                        <td className="px-6 py-5 text-primary">{rate.name}</td>
                                        <td className="px-6 py-5 text-secondary">
                                            {className(rate.taxClass)}
                                        </td>
                                        <td className="px-6 py-5 text-secondary">{rate.country}</td>
                                        <td className="px-6 py-5 text-secondary">{rate.region ?? "—"}</td>
                                        <td className="px-6 py-5 text-primary">{rate.rate}%</td>
                                        <td className="px-6 py-5">
                                            <span
                                                className={`inline-flex px-2 py-1 border font-label-micro text-label-micro uppercase tracking-widest ${
                                                    rate.isActive
                                                        ? "border-primary text-primary"
                                                        : "border-outline-variant text-secondary"
                                                }`}
                                            >
                                                {rate.isActive ? "Active" : "Off"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-5 text-end whitespace-nowrap">
                                            <button
                                                className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary me-4"
                                                onClick={() =>
                                                    setRateDraft({
                                                        _id: rate._id,
                                                        name: rate.name,
                                                        taxClass:
                                                            typeof rate.taxClass === "object"
                                                                ? rate.taxClass._id
                                                                : rate.taxClass,
                                                        country: rate.country,
                                                        region: rate.region ?? "",
                                                        rate: String(rate.rate),
                                                    })
                                                }
                                                type="button"
                                            >
                                                
                                                {t("edit")}
                                            </button>
                                            <button
                                                className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary"
                                                onClick={() => remove(() => adminApi.deleteTaxRate(rate._id))}
                                                type="button"
                                            >
                                                
                                                {t("delete")}
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <p className="mt-stack-md font-label-micro text-label-micro text-secondary leading-relaxed">
                    
                    {t("the_rate_resolved_at_checkout_is_stored_on_the_o")}
                </p>
            </section>

            {classDraft && (
                <SlideOver
                    footer={
                        <>
                            <button
                                className="flex-1 py-3 border border-outline-variant font-button-text text-button-text uppercase tracking-widest"
                                onClick={() => setClassDraft(null)}
                                type="button"
                            >
                                
                                {t("cancel")}
                            </button>
                            <button
                                className="flex-1 py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest disabled:opacity-40"
                                disabled={state.saving}
                                form="class-form"
                                type="submit"
                            >
                                
                                {t("save")}
                            </button>
                        </>
                    }
                    onClose={() => setClassDraft(null)}
                    title={t("new_tax_class")}
                >
                    <form className="space-y-6" id="class-form" onSubmit={saveClass}>
                        <AdminField label={t("name")}>
                            <input
                                className={adminInputClass}
                                onChange={(event) =>
                                    setClassDraft((current) => ({ ...current!, name: event.target.value }))
                                }
                                placeholder={t("standard_rate")}
                                required
                                value={classDraft.name}
                            />
                        </AdminField>
                        <AdminField label={t("code")}>
                            <input
                                className={`${adminInputClass} uppercase`}
                                onChange={(event) =>
                                    setClassDraft((current) => ({ ...current!, code: event.target.value }))
                                }
                                placeholder={t("standard")}
                                required
                                value={classDraft.code}
                            />
                        </AdminField>
                        <label className="flex items-center justify-between gap-4 p-4 border border-outline-variant cursor-pointer">
                            <span className="font-body-main text-primary">{t("make_this_the_default_class")}</span>
                            <input
                                checked={classDraft.isDefault}
                                className="w-5 h-5 accent-[var(--c-primary)]"
                                onChange={(event) =>
                                    setClassDraft((current) => ({
                                        ...current!,
                                        isDefault: event.target.checked,
                                    }))
                                }
                                type="checkbox"
                            />
                        </label>
                    </form>
                </SlideOver>
            )}

            {rateDraft && (
                <SlideOver
                    footer={
                        <>
                            <button
                                className="flex-1 py-3 border border-outline-variant font-button-text text-button-text uppercase tracking-widest"
                                onClick={() => setRateDraft(null)}
                                type="button"
                            >
                                
                                {t("cancel")}
                            </button>
                            <button
                                className="flex-1 py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest disabled:opacity-40"
                                disabled={state.saving}
                                form="rate-form"
                                type="submit"
                            >
                                
                                {t("save_rate")}
                            </button>
                        </>
                    }
                    onClose={() => setRateDraft(null)}
                    title={rateDraft._id ? "Edit tax rate" : "Add tax rate"}
                >
                    <form className="space-y-6" id="rate-form" onSubmit={saveRate}>
                        <AdminField label={t("rate_name")}>
                            <input
                                className={adminInputClass}
                                onChange={(event) =>
                                    setRateDraft((current) => ({ ...current!, name: event.target.value }))
                                }
                                placeholder={t("egypt_vat")}
                                required
                                value={rateDraft.name}
                            />
                        </AdminField>

                        <AdminField label={t("tax_class")}>
                            <select
                                className={adminInputClass}
                                onChange={(event) =>
                                    setRateDraft((current) => ({ ...current!, taxClass: event.target.value }))
                                }
                                value={rateDraft.taxClass}
                            >
                                {classes.map((taxClass) => (
                                    <option key={taxClass._id} value={taxClass._id}>
                                        {taxClass.name}
                                    </option>
                                ))}
                            </select>
                        </AdminField>

                        <AdminField label={t("country")}>
                            <input
                                className={`${adminInputClass} uppercase`}
                                maxLength={2}
                                onChange={(event) =>
                                    setRateDraft((current) => ({ ...current!, country: event.target.value }))
                                }
                                placeholder={t("eg")}
                                required
                                value={rateDraft.country}
                            />
                        </AdminField>

                        <AdminField hint="Leave blank to apply to the whole country." label={t("region")}>
                            <input
                                className={adminInputClass}
                                onChange={(event) =>
                                    setRateDraft((current) => ({ ...current!, region: event.target.value }))
                                }
                                value={rateDraft.region}
                            />
                        </AdminField>

                        <AdminField label={t("percentage")}>
                            <input
                                className={adminInputClass}
                                max={100}
                                min={0}
                                onChange={(event) =>
                                    setRateDraft((current) => ({ ...current!, rate: event.target.value }))
                                }
                                step="0.01"
                                type="number"
                                value={rateDraft.rate}
                            />
                        </AdminField>
                    </form>
                </SlideOver>
            )}
        </div>
    );
}
