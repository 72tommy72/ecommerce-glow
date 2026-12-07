/**
 * Mirrors the token set exported by Stitch (monochrome_editorial/DESIGN.md)
 * so the generated markup keeps working class-for-class.
 */
import type { Config } from "tailwindcss";

const config: Config = {
    darkMode: "class",
    content: ["./index.html", "./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                "accent": "var(--c-accent)",
                "accent-fill": "var(--c-accent-fill)",
                "on-accent-fill": "var(--c-on-accent-fill)",
                "surface-tint": "var(--c-surface-tint)",
                primary: "var(--c-primary)",
                "on-primary": "var(--c-on-primary)",
                "primary-container": "var(--c-primary-container)",
                "on-primary-container": "var(--c-on-primary-container)",
                secondary: "var(--c-secondary)",
                "on-secondary": "var(--c-on-secondary)",
                "secondary-container": "var(--c-secondary-container)",
                "on-secondary-container": "var(--c-on-secondary-container)",
                "secondary-fixed-dim": "var(--c-secondary-fixed-dim)",
                tertiary: "var(--c-tertiary)",
                "on-tertiary": "var(--c-on-tertiary)",
                background: "var(--c-background)",
                "on-background": "var(--c-on-background)",
                surface: "var(--c-surface)",
                "surface-dim": "var(--c-surface-dim)",
                "surface-bright": "var(--c-surface-bright)",
                "surface-container-lowest": "var(--c-surface-container-lowest)",
                "surface-container-low": "var(--c-surface-container-low)",
                "surface-container": "var(--c-surface-container)",
                "surface-container-high": "var(--c-surface-container-high)",
                "surface-container-highest": "var(--c-surface-container-highest)",
                "surface-variant": "var(--c-surface-variant)",
                "on-surface": "var(--c-on-surface)",
                "on-surface-variant": "var(--c-on-surface-variant)",
                "inverse-surface": "var(--c-inverse-surface)",
                "inverse-on-surface": "var(--c-inverse-on-surface)",
                "inverse-primary": "var(--c-inverse-primary)",
                outline: "var(--c-outline)",
                "outline-variant": "var(--c-outline-variant)",
                error: "var(--c-error)",
                "on-error": "var(--c-on-error)",
                "error-container": "var(--c-error-container)",
                "on-error-container": "var(--c-on-error-container)",
            },
            borderRadius: {
                DEFAULT: "0.25rem",
                lg: "8px",
                xl: "0.75rem",
                full: "9999px",
            },
            spacing: {
                "max-width": "1440px",
                "section-v-rhythm": "80px",
                gutter: "24px",
                margin: "40px",
                "stack-sm": "8px",
                "stack-md": "16px",
                "stack-lg": "32px",
            },
            maxWidth: {
                "max-width": "1440px",
            },
            fontFamily: {
                "body-main": ["Inter", "system-ui", "sans-serif"],
                "button-text": ["Inter", "system-ui", "sans-serif"],
                "label-micro": ["Inter", "system-ui", "sans-serif"],
                // Bodoni carries no Arabic glyphs, so the Arabic face follows it in
                // the stack and takes over for Arabic runs without any JS.
                "display-md": ["Bodoni Moda", "Noto Naskh Arabic", "Georgia", "serif"],
                "display-lg": ["Bodoni Moda", "Noto Naskh Arabic", "Georgia", "serif"],
                "display-mobile": ["Bodoni Moda", "Noto Naskh Arabic", "Georgia", "serif"],
                display: ["Bodoni Moda", "Noto Naskh Arabic", "Georgia", "serif"],
            },
            keyframes: {
                marquee: {
                    from: { transform: "translateX(0)" },
                    to: { transform: "translateX(-50%)" },
                },
            },
            fontSize: {
                "body-main": ["15px", { lineHeight: "1.6", letterSpacing: "0", fontWeight: "400" }],
                "button-text": ["13px", { lineHeight: "1", letterSpacing: "0.12em", fontWeight: "500" }],
                "label-micro": ["11px", { lineHeight: "1", letterSpacing: "0.08em", fontWeight: "600" }],
                "display-md": ["clamp(26px, 3vw, 36px)", { lineHeight: "1.15", letterSpacing: "-0.01em", fontWeight: "400" }],
                "display-lg": ["clamp(38px, 5vw, 60px)", { lineHeight: "1.08", letterSpacing: "-0.02em", fontWeight: "400" }],
                "display-mobile": ["26px", { lineHeight: "1.15", letterSpacing: "-0.01em", fontWeight: "400" }],
            },
        },
    },
    plugins: [
        /**
         * Tailwind 3 has no built-in `rtl:` variant, so a class written with
         * that prefix is silently dropped rather than flagged. Registering it
         * here is what makes the mirrored icons in Icon.tsx actually apply.
         */
        ({ addVariant }) => {
            addVariant("rtl", '&:where([dir="rtl"] *)');
            addVariant("ltr", '&:where([dir="ltr"] *)');
        },
    ],
};

export default config;
