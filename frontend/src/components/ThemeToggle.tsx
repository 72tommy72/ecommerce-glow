import { useEffect, useState } from "react";
import Icon from "./Icon";

type Theme = "dark" | "light";

const read = (): Theme =>
    (document.documentElement.dataset.theme as Theme | undefined) ?? "dark";

/**
 * The palette lives in CSS custom properties, so switching is one attribute on
 * <html>; nothing here needs to know which components exist.
 */
export default function ThemeToggle() {
    const [theme, setTheme] = useState<Theme>(read);

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        try {
            localStorage.setItem("theme", theme);
        } catch {
            /* private mode blocks storage; the choice still applies this session */
        }
    }, [theme]);

    const next = theme === "dark" ? "light" : "dark";

    return (
        <button
            aria-label={`Switch to ${next} theme`}
            className="text-primary hover:opacity-70 transition-opacity"
            onClick={() => setTheme(next)}
            title={`Switch to ${next} theme`}
            type="button"
        >
            <Icon className="!text-xl" name={theme === "dark" ? "light_mode" : "dark_mode"} />
        </button>
    );
}
