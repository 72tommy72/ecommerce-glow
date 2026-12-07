import { useState, type ReactNode } from "react";
import Icon from "./Icon";

interface FilterSectionProps {
    title: string;
    children: ReactNode;
    defaultOpen?: boolean;
}

/** Collapsible sidebar block used by the catalogue filters. */
export default function FilterSection({ title, children, defaultOpen = true }: FilterSectionProps) {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <div className="border-b border-outline-variant pb-stack-md">
            <button
                className="flex justify-between items-center w-full group"
                onClick={() => setOpen((current) => !current)}
                type="button"
            >
                <span className="font-label-micro text-label-micro uppercase tracking-widest text-primary">
                    {title}
                </span>
                <Icon className={`transition-transform ${open ? "" : "-rotate-90"}`} name="expand_more" />
            </button>

            <div
                className={`filter-content mt-stack-md space-y-3 max-h-[320px] ${
                    open ? "" : "filter-collapsed"
                }`}
            >
                {children}
            </div>
        </div>
    );
}
