import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ar } from "../locales/ar";
import { en } from "../locales/en";

export type Locale = "en" | "ar";

const DICTIONARIES: Record<Locale, Record<string, string>> = { en, ar };

interface LocaleValue {
    locale: Locale;
    dir: "ltr" | "rtl";
    setLocale: (next: Locale) => void;
    /** Looks a key up in the active dictionary. */
    t: (key: string, vars?: Record<string, string | number>) => string;
    /** Locale-aware number, currency and date formatting. */
    formatNumber: (value: number) => string;
    formatMoney: (value: number) => string;
    formatDate: (value: string | Date) => string;
}

const LocaleContext = createContext<LocaleValue | null>(null);

const read = (): Locale => {
    if (typeof document === "undefined") return "en";
    const stored = document.documentElement.lang;
    return stored === "ar" ? "ar" : "en";
};

export function LocaleProvider({ children }: { children: ReactNode }) {
    const [locale, setLocaleState] = useState<Locale>(read);

    const dir = locale === "ar" ? "rtl" : "ltr";

    useEffect(() => {
        const root = document.documentElement;
        root.lang = locale;
        root.dir = dir;
        try {
            localStorage.setItem("locale", locale);
        } catch {
            /* private mode blocks storage; the choice still applies this session */
        }
    }, [locale, dir]);

    const setLocale = useCallback((next: Locale) => setLocaleState(next), []);

    /**
     * A missing key returns the key itself rather than an empty string, so an
     * untranslated label shows up as readable text in the interface instead of
     * silently collapsing the layout.
     */
    const t = useCallback(
        (key: string, vars?: Record<string, string | number>) => {
            const table = DICTIONARIES[locale];
            let value = table[key] ?? DICTIONARIES.en[key] ?? key;
            if (vars) {
                for (const [name, replacement] of Object.entries(vars)) {
                    value = value.replace(new RegExp(`\\{${name}\\}`, "g"), String(replacement));
                }
            }
            return value;
        },
        [locale]
    );

    const value = useMemo<LocaleValue>(() => {
        // Arabic here uses Western digits: Egyptian storefronts overwhelmingly
        // price in them, and mixing numeral systems across a cart is worse
        // than being consistent.
        const tag = locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";

        return {
            locale,
            dir,
            setLocale,
            t,
            formatNumber: (n: number) => new Intl.NumberFormat(tag).format(n),
            formatMoney: (n: number) =>
                new Intl.NumberFormat(tag, {
                    style: "currency",
                    currency: "EGP",
                    maximumFractionDigits: 0,
                }).format(n),
            formatDate: (d: string | Date) =>
                new Intl.DateTimeFormat(tag, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                }).format(typeof d === "string" ? new Date(d) : d),
        };
    }, [locale, dir, setLocale, t]);

    return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleValue {
    const context = useContext(LocaleContext);
    if (!context) throw new Error("useLocale must be used inside a LocaleProvider");
    return context;
}

/** Shorthand for the common case of only needing the lookup function. */
export const useT = () => useLocale().t;
