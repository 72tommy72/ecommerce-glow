import { useLocale } from "../context/LocaleContext";

/**
 * Each label is written in its own script, so the option is legible to
 * somebody who cannot read the language currently on screen.
 */
export default function LocaleToggle() {
    const { locale, setLocale } = useLocale();
    const next = locale === "en" ? "ar" : "en";

    return (
        <button
            aria-label={next === "ar" ? "التبديل إلى العربية" : "Switch to English"}
            className="font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors px-2 py-1"
            onClick={() => setLocale(next)}
            type="button"
        >
            {next === "ar" ? "العربية" : "EN"}
        </button>
    );
}
