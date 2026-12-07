import type { ReactNode } from "react";
import { useEffect } from "react";
import Icon from "../Icon";
import { useT } from "../../context/LocaleContext";

interface SlideOverProps {
    title: string;
    subtitle?: string;
    onClose: () => void;
    children: ReactNode;
    footer?: ReactNode;
    width?: "md" | "lg";
}

/**
 * The admin console edits records in a right-hand panel rather than a centred
 * modal, so the table stays visible behind it and context is never lost.
 */
export default function SlideOver({
    title,
    subtitle,
    onClose,
    children,
    footer,
    width = "md",
}: SlideOverProps) {
    const t = useT();
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <>
            <div
                className="fixed inset-0 bg-[var(--c-inverse-surface)]/20 z-[60]"
                onClick={onClose}
                role="presentation"
            />
            <div
                className={`fixed end-0 top-0 h-full w-full ${
                    width === "lg" ? "max-w-2xl" : "max-w-md"
                    } bg-surface-container-lowest border-s border-outline-variant z-[70] flex flex-col`}
                    >
                    <div className="p-8 border-b border-outline-variant flex justify-between items-start gap-4">
                    <div>
                    <h4 className="font-display-md text-[24px] text-primary">{title}</h4>
                    {subtitle && <p className="text-body-main text-secondary mt-1">{subtitle}</p>}
                    </div>
                    <button
                    aria-label={t("close")}
                    className="text-secondary hover:text-primary"
                    onClick={onClose}
                    type="button"
                    >
                    <Icon name="close" />
                    </button>
                    </div>

                    <div className="flex-1 p-8 space-y-6 overflow-y-auto">{children}</div>

                    {footer && (
                    <div className="p-8 border-t border-outline-variant flex gap-3">{footer}</div>
                    )}
                    </div>
                    </>
                    );
                    }
