import type { OrderStatus } from "../types/models";

/** Order status colours follow the exported palette. */
const STYLES: Record<OrderStatus, string> = {
    placed: "bg-tertiary-fixed text-on-tertiary-fixed",
    shipped: "bg-secondary-container text-on-secondary-container",
    delivered: "bg-surface-container-highest text-on-surface",
    canceled: "bg-error-container text-on-error-container",
    refunded: "bg-error-container text-on-error-container",
};

export default function StatusPill({ status }: { status: OrderStatus }) {
    return (
        <span
            className={`inline-flex items-center px-3 py-1 rounded-full font-label-micro text-[10px] uppercase tracking-wider ${
                STYLES[status] ?? "bg-surface-container text-secondary"
            }`}
        >
            {status}
        </span>
    );
}
