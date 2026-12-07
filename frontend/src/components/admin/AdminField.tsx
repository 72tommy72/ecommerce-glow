import type { ReactNode } from "react";

/** Uppercase micro-label above a control — the console's standard field shape. */
export default function AdminField({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: ReactNode;
}) {
    return (
        <label className="block">
            <span className="block font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                {label}
            </span>
            {children}
            {hint && <span className="block text-[12px] text-secondary mt-2 leading-relaxed">{hint}</span>}
        </label>
    );
}

export const adminInputClass =
    "w-full h-11 px-3 border border-outline-variant bg-transparent font-body-main text-body-main focus:outline-none focus:border-primary";
