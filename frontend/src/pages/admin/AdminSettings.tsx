import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import type { Setting } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import { adminInputClass } from "../../components/admin/AdminField";
import { useT } from "../../context/LocaleContext";

const GROUP_ORDER = ["store", "orders", "shipping", "tax", "inventory", "loyalty"];

const GROUP_LABEL: Record<string, string> = {
    store: "Store",
    orders: "Orders",
    shipping: "Delivery",
    tax: "Tax",
    inventory: "Inventory",
    loyalty: "Loyalty",
};

export default function AdminSettings() {
    const t = useT();
    const [settings, setSettings] = useState<Setting[]>([]);
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [state, setState] = useState({ loading: true, error: null as string | null });
    const [savingKey, setSavingKey] = useState<string | null>(null);

    const load = () =>
        adminApi
            .settings()
            .then((items) => {
                setSettings(items);
                setDrafts(
                    Object.fromEntries(items.map((setting) => [setting.key, String(setting.value ?? "")]))
                );
                setState({ loading: false, error: null });
            })
            .catch((error: unknown) => setState({ loading: false, error: getErrorMessage(error) }));

    useEffect(() => {
        void load();
    }, []);

    const grouped = useMemo(() => {
        const byGroup = new Map<string, Setting[]>();
        for (const setting of settings) {
            const list = byGroup.get(setting.group) ?? [];
            list.push(setting);
            byGroup.set(setting.group, list);
        }

        return [...byGroup.entries()].sort(
            ([a], [b]) =>
                (GROUP_ORDER.indexOf(a) === -1 ? 99 : GROUP_ORDER.indexOf(a)) -
                (GROUP_ORDER.indexOf(b) === -1 ? 99 : GROUP_ORDER.indexOf(b))
        );
    }, [settings]);

    const commit = async (setting: Setting, rawValue: string | boolean) => {
        setSavingKey(setting.key);
        setState((current) => ({ ...current, error: null }));

        const value =
            setting.type === "number"
                ? Number(rawValue)
                : setting.type === "boolean"
                  ? Boolean(rawValue)
                  : setting.type === "json"
                    ? (() => {
                          try {
                              return JSON.parse(String(rawValue));
                          } catch {
                              return undefined;
                          }
                      })()
                    : String(rawValue);

        if (value === undefined) {
            setState((current) => ({ ...current, error: `${setting.key} is not valid JSON` }));
            setSavingKey(null);
            return;
        }

        try {
            await adminApi.updateSetting(setting.key, value);
            await load();
        } catch (error) {
            setState((current) => ({ ...current, error: getErrorMessage(error) }));
        } finally {
            setSavingKey(null);
        }
    };

    const reset = async (setting: Setting) => {
        setSavingKey(setting.key);
        try {
            await adminApi.resetSetting(setting.key);
            await load();
        } catch (error) {
            setState((current) => ({ ...current, error: getErrorMessage(error) }));
        } finally {
            setSavingKey(null);
        }
    };

    if (state.loading) return <Loading label={t("loading_settings")} />;
    if (state.error && settings.length === 0) return <ErrorState message={state.error} />;

    return (
        <div>
            <div className="mb-stack-lg">
                <h3 className="font-display-md text-display-md text-primary">{t("settings")}</h3>
                <p className="font-body-main text-secondary mt-2">
                    
                    {t("runtime_configuration_changes_take_effect_immedi")}
                </p>
            </div>

            {state.error && (
                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container mb-stack-md">
                    {state.error}
                </p>
            )}

            <div className="space-y-section-v-rhythm">
                {grouped.map(([group, entries]) => (
                    <section key={group}>
                        <h4 className="font-display-md text-[24px] text-primary mb-stack-md pb-3 border-b border-outline-variant">
                            {GROUP_LABEL[group] ?? group}
                        </h4>

                        <div className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
                            {entries.map((setting) => (
                                <div
                                    className="p-6 border-b border-outline-variant last:border-0 flex flex-col md:flex-row md:items-center gap-4"
                                    key={setting.key}
                                >
                                    <div className="flex-1 min-w-0">
                                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-primary flex items-center gap-3 flex-wrap">
                                            {setting.key}
                                            {setting.isDefault && (
                                                <span className="px-2 py-0.5 border border-outline-variant text-secondary normal-case tracking-normal">
                                                    
                                                    {t("default")}
                                                </span>
                                            )}
                                        </p>
                                        {setting.description && (
                                            <p className="font-body-main text-secondary mt-1">
                                                {setting.description}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-3 md:w-80 shrink-0">
                                        {setting.type === "boolean" ? (
                                            <label className="flex items-center gap-3 cursor-pointer ms-auto">
                                                <span className="font-body-main text-secondary">
                                                    {Boolean(setting.value) ? "On" : "Off"}
                                                </span>
                                                <input
                                                    checked={Boolean(setting.value)}
                                                    className="w-5 h-5 accent-[var(--c-primary)]"
                                                    disabled={savingKey === setting.key}
                                                    onChange={(event) => commit(setting, event.target.checked)}
                                                    type="checkbox"
                                                />
                                            </label>
                                        ) : (
                                            <input
                                                className={adminInputClass}
                                                disabled={savingKey === setting.key}
                                                onBlur={() => {
                                                    const draft = drafts[setting.key] ?? "";
                                                    if (draft !== String(setting.value ?? "")) {
                                                        void commit(setting, draft);
                                                    }
                                                }}
                                                onChange={(event) =>
                                                    setDrafts((current) => ({
                                                        ...current,
                                                        [setting.key]: event.target.value,
                                                    }))
                                                }
                                                type={setting.type === "number" ? "number" : "text"}
                                                value={drafts[setting.key] ?? ""}
                                            />
                                        )}

                                        {/* Reset only exists for settings that have been overridden. */}
                                        {!setting.isDefault && (
                                            <button
                                                className="font-button-text text-button-text uppercase tracking-widest text-secondary hover:text-primary whitespace-nowrap disabled:opacity-40"
                                                disabled={savingKey === setting.key}
                                                onClick={() => reset(setting)}
                                                type="button"
                                            >
                                                
                                                {t("reset")}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}
