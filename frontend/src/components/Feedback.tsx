import type { ReactNode } from "react";
import { useT } from "../context/LocaleContext";

/** Shared loading / empty / error states in the editorial voice. */

export function Loading({ label = "Loading" }: { label?: string }) {
    return (
        <div className="py-section-v-rhythm flex flex-col items-center justify-center space-y-stack-md">
            <span className="thin-spinner" />
            <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                {label}
            </p>
        </div>
    );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
    const t = useT();
    return (
        <div className="py-section-v-rhythm text-center">
            <p className="font-body-main text-secondary mb-stack-md">{message}</p>
            {onRetry && (
                <button
                    className="font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-primary pb-1"
                    onClick={onRetry}
                    type="button"
                >
                    
                    {t("try_again")}
                </button>
            )}
        </div>
    );
}

interface EmptyStateProps {
    title: string;
    description?: string;
    action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
    return (
        <div className="py-section-v-rhythm text-center max-w-md mx-auto">
            <h2 className="font-display-md text-display-md text-primary mb-stack-md">{title}</h2>
            {description && <p className="text-secondary mb-stack-lg">{description}</p>}
            {action}
        </div>
    );
}
