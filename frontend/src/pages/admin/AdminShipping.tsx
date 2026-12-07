import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatPrice } from "../../lib/format";
import type { ShippingMethod, ShippingZone } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import SlideOver from "../../components/admin/SlideOver";
import AdminField, { adminInputClass } from "../../components/admin/AdminField";
import { useT } from "../../context/LocaleContext";

interface ZoneDraft {
    _id?: string;
    name: string;
    countries: string;
}

interface MethodDraft {
    _id?: string;
    zone: string;
    name: string;
    pricingType: "flat" | "weight";
    priceCents: string;
    perKiloCents: string;
    minDeliveryDays: string;
    maxDeliveryDays: string;
    freeAboveCents: string;
}

const emptyMethod: MethodDraft = {
    zone: "",
    name: "",
    pricingType: "flat",
    priceCents: "0",
    perKiloCents: "0",
    minDeliveryDays: "1",
    maxDeliveryDays: "3",
    freeAboveCents: "0",
};

export default function AdminShipping() {
    const t = useT();
    const [zones, setZones] = useState<ShippingZone[]>([]);
    const [methods, setMethods] = useState<ShippingMethod[]>([]);
    const [state, setState] = useState({ loading: true, saving: false, error: null as string | null });

    const [zoneDraft, setZoneDraft] = useState<ZoneDraft | null>(null);
    const [methodDraft, setMethodDraft] = useState<MethodDraft | null>(null);

    const load = () =>
        Promise.all([adminApi.shippingZones(), adminApi.shippingMethods()])
            .then(([loadedZones, loadedMethods]) => {
                setZones(loadedZones);
                setMethods(loadedMethods);
                setState({ loading: false, saving: false, error: null });
            })
            .catch((error: unknown) =>
                setState({ loading: false, saving: false, error: getErrorMessage(error) })
            );

    useEffect(() => {
        void load();
    }, []);

    const saveZone = async (event: FormEvent) => {
        event.preventDefault();
        if (!zoneDraft) return;

        setState((current) => ({ ...current, saving: true, error: null }));
        const body = {
            name: zoneDraft.name.trim(),
            countries: zoneDraft.countries
                .split(",")
                .map((code) => code.trim().toUpperCase())
                .filter(Boolean),
        };

        try {
            if (zoneDraft._id) await adminApi.updateShippingZone(zoneDraft._id, body);
            else await adminApi.createShippingZone(body);
            setZoneDraft(null);
            await load();
        } catch (error) {
            setState((current) => ({ ...current, saving: false, error: getErrorMessage(error) }));
        }
    };

    const saveMethod = async (event: FormEvent) => {
        event.preventDefault();
        if (!methodDraft) return;

        setState((current) => ({ ...current, saving: true, error: null }));
        const body = {
            zone: methodDraft.zone,
            name: methodDraft.name.trim(),
            pricingType: methodDraft.pricingType,
            priceCents: Number(methodDraft.priceCents) || 0,
            perKiloCents: Number(methodDraft.perKiloCents) || 0,
            minDeliveryDays: Number(methodDraft.minDeliveryDays) || 1,
            maxDeliveryDays: Number(methodDraft.maxDeliveryDays) || 1,
            freeAboveCents: Number(methodDraft.freeAboveCents) || 0,
        };

        try {
            if (methodDraft._id) await adminApi.updateShippingMethod(methodDraft._id, body);
            else await adminApi.createShippingMethod(body);
            setMethodDraft(null);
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

    if (state.loading) return <Loading label={t("loading_delivery")} />;
    if (state.error && zones.length === 0) return <ErrorState message={state.error} />;

    const zoneName = (zone: ShippingMethod["zone"]) =>
        typeof zone === "object" ? zone.name : (zones.find((entry) => entry._id === zone)?.name ?? "—");

    return (
        <div className="space-y-section-v-rhythm">
            {state.error && (
                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                    {state.error}
                </p>
            )}

            {/* Zones */}
            <section>
                <div className="flex justify-between items-end mb-stack-md">
                    <h3 className="font-display-md text-display-md text-primary">{t("zones")}</h3>
                    <button
                        className="px-4 py-2 border border-outline-variant font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container transition-colors"
                        onClick={() => setZoneDraft({ name: "", countries: "" })}
                        type="button"
                    >
                        
                        {t("add_zone")}
                    </button>
                </div>

                <div className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
                    {zones.length === 0 ? (
                        <p className="p-6 font-body-main text-secondary">{t("no_zones_defined_yet")}</p>
                    ) : (
                        zones.map((zone) => (
                            <div
                                className="flex flex-wrap justify-between items-center gap-4 px-6 py-5 border-b border-outline-variant last:border-0"
                                key={zone._id}
                            >
                                <div>
                                    <p className="font-medium text-primary">{zone.name}</p>
                                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-1">
                                        {zone.countries.join(" · ")}
                                    </p>
                                </div>
                                <div className="flex gap-4">
                                    <button
                                        className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary"
                                        onClick={() =>
                                            setZoneDraft({
                                                _id: zone._id,
                                                name: zone.name,
                                                countries: zone.countries.join(", "),
                                            })
                                        }
                                        type="button"
                                    >
                                        
                                        {t("edit")}
                                    </button>
                                    <button
                                        className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary"
                                        onClick={() => remove(() => adminApi.deleteShippingZone(zone._id))}
                                        type="button"
                                    >
                                        
                                        {t("delete")}
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </section>

            {/* Methods */}
            <section>
                <div className="flex justify-between items-end mb-stack-md">
                    <h3 className="font-display-md text-display-md text-primary">{t("methods")}</h3>
                    <button
                        className="px-4 py-2 border border-outline-variant font-button-text text-button-text uppercase tracking-widest hover:bg-surface-container transition-colors disabled:opacity-40"
                        disabled={zones.length === 0}
                        onClick={() => setMethodDraft({ ...emptyMethod, zone: zones[0]?._id ?? "" })}
                        type="button"
                    >
                        
                        {t("add_method")}
                    </button>
                </div>

                <div className="border border-outline-variant overflow-x-auto bg-surface-container-lowest">
                    <table className="w-full text-start border-collapse min-w-[860px]">
                        <thead>
                            <tr className="bg-surface-container-low border-b border-outline-variant">
                                {["Name", "Zone", "Pricing", "Price", "Window", "Free above", ""].map(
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
                            {methods.length === 0 ? (
                                <tr>
                                    <td className="px-6 py-6 text-secondary" colSpan={7}>
                                        
                                        {t("no_delivery_methods_yet")}
                                    </td>
                                </tr>
                            ) : (
                                methods.map((method) => (
                                    <tr
                                        className="border-b border-outline-variant last:border-0 hover:bg-surface-container-low transition-colors"
                                        key={method._id}
                                    >
                                        <td className="px-6 py-5 text-primary">{method.name}</td>
                                        <td className="px-6 py-5 text-secondary">{zoneName(method.zone)}</td>
                                        <td className="px-6 py-5 text-secondary capitalize">
                                            {method.pricingType}
                                        </td>
                                        <td className="px-6 py-5 text-primary">
                                            {formatPrice(method.priceCents)}
                                            {method.pricingType === "weight" &&
                                                ` + ${formatPrice(method.perKiloCents ?? 0)}/kg`}
                                        </td>
                                        <td className="px-6 py-5 text-secondary">
                                            {method.minDeliveryDays}–{method.maxDeliveryDays}  {t("days")}
                                        </td>
                                        <td className="px-6 py-5 text-secondary">
                                            {method.freeAboveCents > 0
                                                ? formatPrice(method.freeAboveCents)
                                                : "—"}
                                        </td>
                                        <td className="px-6 py-5 text-end whitespace-nowrap">
                                            <button
                                                className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary me-4"
                                                onClick={() =>
                                                    setMethodDraft({
                                                        _id: method._id,
                                                        zone:
                                                            typeof method.zone === "object"
                                                                ? method.zone._id
                                                                : method.zone,
                                                        name: method.name,
                                                        pricingType: method.pricingType,
                                                        priceCents: String(method.priceCents),
                                                        perKiloCents: String(method.perKiloCents ?? 0),
                                                        minDeliveryDays: String(method.minDeliveryDays),
                                                        maxDeliveryDays: String(method.maxDeliveryDays),
                                                        freeAboveCents: String(method.freeAboveCents),
                                                    })
                                                }
                                                type="button"
                                            >
                                                
                                                {t("edit")}
                                            </button>
                                            <button
                                                className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary"
                                                onClick={() =>
                                                    remove(() => adminApi.deleteShippingMethod(method._id))
                                                }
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
            </section>

            {zoneDraft && (
                <SlideOver
                    footer={
                        <>
                            <button
                                className="flex-1 py-3 border border-outline-variant font-button-text text-button-text uppercase tracking-widest"
                                onClick={() => setZoneDraft(null)}
                                type="button"
                            >
                                
                                {t("cancel")}
                            </button>
                            <button
                                className="flex-1 py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest disabled:opacity-40"
                                disabled={state.saving}
                                form="zone-form"
                                type="submit"
                            >
                                
                                {t("save")}
                            </button>
                        </>
                    }
                    onClose={() => setZoneDraft(null)}
                    subtitle="Group the countries that share delivery pricing"
                    title={zoneDraft._id ? "Edit zone" : "New zone"}
                >
                    <form className="space-y-6" id="zone-form" onSubmit={saveZone}>
                        <AdminField label={t("name")}>
                            <input
                                className={adminInputClass}
                                onChange={(event) =>
                                    setZoneDraft((current) => ({ ...current!, name: event.target.value }))
                                }
                                placeholder={t("domestic")}
                                required
                                value={zoneDraft.name}
                            />
                        </AdminField>
                        <AdminField hint="Two-letter country codes, comma separated." label={t("countries")}>
                            <input
                                className={adminInputClass}
                                onChange={(event) =>
                                    setZoneDraft((current) => ({
                                        ...current!,
                                        countries: event.target.value,
                                    }))
                                }
                                placeholder={t("eg_sa_ae")}
                                required
                                value={zoneDraft.countries}
                            />
                        </AdminField>
                    </form>
                </SlideOver>
            )}

            {methodDraft && (
                <SlideOver
                    footer={
                        <>
                            <button
                                className="flex-1 py-3 border border-outline-variant font-button-text text-button-text uppercase tracking-widest"
                                onClick={() => setMethodDraft(null)}
                                type="button"
                            >
                                
                                {t("cancel")}
                            </button>
                            <button
                                className="flex-1 py-3 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest disabled:opacity-40"
                                disabled={state.saving}
                                form="method-form"
                                type="submit"
                            >
                                
                                {t("save")}
                            </button>
                        </>
                    }
                    onClose={() => setMethodDraft(null)}
                    title={methodDraft._id ? "Edit method" : "New method"}
                >
                    <form className="space-y-6" id="method-form" onSubmit={saveMethod}>
                        <AdminField label={t("name")}>
                            <input
                                className={adminInputClass}
                                onChange={(event) =>
                                    setMethodDraft((current) => ({ ...current!, name: event.target.value }))
                                }
                                placeholder={t("standard_2")}
                                required
                                value={methodDraft.name}
                            />
                        </AdminField>

                        <AdminField label={t("zone")}>
                            <select
                                className={adminInputClass}
                                onChange={(event) =>
                                    setMethodDraft((current) => ({ ...current!, zone: event.target.value }))
                                }
                                value={methodDraft.zone}
                            >
                                {zones.map((zone) => (
                                    <option key={zone._id} value={zone._id}>
                                        {zone.name}
                                    </option>
                                ))}
                            </select>
                        </AdminField>

                        <AdminField label={t("pricing_type")}>
                            <div className="flex gap-3">
                                {(["flat", "weight"] as const).map((option) => (
                                    <button
                                        className={`flex-1 py-3 font-button-text text-button-text uppercase tracking-widest ${
                                            methodDraft.pricingType === option
                                                ? "bg-primary text-on-primary"
                                                : "border border-outline-variant text-secondary"
                                        }`}
                                        key={option}
                                        onClick={() =>
                                            setMethodDraft((current) => ({ ...current!, pricingType: option }))
                                        }
                                        type="button"
                                    >
                                        {option === "flat" ? "Flat" : "Per kilo"}
                                    </button>
                                ))}
                            </div>
                        </AdminField>

                        <AdminField label={t("base_price_minor_units")}>
                            <input
                                className={adminInputClass}
                                min={0}
                                onChange={(event) =>
                                    setMethodDraft((current) => ({
                                        ...current!,
                                        priceCents: event.target.value,
                                    }))
                                }
                                type="number"
                                value={methodDraft.priceCents}
                            />
                        </AdminField>

                        {/* Only meaningful for weight pricing, so only shown there. */}
                        {methodDraft.pricingType === "weight" && (
                            <AdminField label={t("price_per_kilo_minor_units")}>
                                <input
                                    className={adminInputClass}
                                    min={0}
                                    onChange={(event) =>
                                        setMethodDraft((current) => ({
                                            ...current!,
                                            perKiloCents: event.target.value,
                                        }))
                                    }
                                    type="number"
                                    value={methodDraft.perKiloCents}
                                />
                            </AdminField>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                            <AdminField label={t("min_days")}>
                                <input
                                    className={adminInputClass}
                                    min={0}
                                    onChange={(event) =>
                                        setMethodDraft((current) => ({
                                            ...current!,
                                            minDeliveryDays: event.target.value,
                                        }))
                                    }
                                    type="number"
                                    value={methodDraft.minDeliveryDays}
                                />
                            </AdminField>
                            <AdminField label={t("max_days")}>
                                <input
                                    className={adminInputClass}
                                    min={0}
                                    onChange={(event) =>
                                        setMethodDraft((current) => ({
                                            ...current!,
                                            maxDeliveryDays: event.target.value,
                                        }))
                                    }
                                    type="number"
                                    value={methodDraft.maxDeliveryDays}
                                />
                            </AdminField>
                        </div>

                        <AdminField
                            hint="Set to 0 to never make this method free."
                            label={t("free_above_minor_units")}
                        >
                            <input
                                className={adminInputClass}
                                min={0}
                                onChange={(event) =>
                                    setMethodDraft((current) => ({
                                        ...current!,
                                        freeAboveCents: event.target.value,
                                    }))
                                }
                                type="number"
                                value={methodDraft.freeAboveCents}
                            />
                        </AdminField>
                    </form>
                </SlideOver>
            )}
        </div>
    );
}
