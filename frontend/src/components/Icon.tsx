interface IconProps {
    name: string;
    className?: string;
}

/**
 * Icons whose meaning is "towards the start / towards the end" rather than
 * "towards the left / towards the right". Under `dir="rtl"` the reading order
 * reverses, so a back arrow has to point the other way — otherwise "back"
 * points forward.
 *
 * Purely pictorial icons (search, person, cart) carry no direction and are
 * deliberately absent.
 */
const MIRRORED = new Set([
    "arrow_back",
    "arrow_forward",
    "arrow_back_ios",
    "arrow_forward_ios",
    "chevron_left",
    "chevron_right",
    "keyboard_arrow_left",
    "keyboard_arrow_right",
    "east",
    "west",
    "reply",
    "undo",
    "redo",
    "trending_flat",
    "double_arrow",
    "subdirectory_arrow_left",
    "subdirectory_arrow_right",
]);

/** Material Symbols wrapper — the icon set used by the design system. */
export default function Icon({ name, className = "" }: IconProps) {
    return (
        <span
            className={`material-symbols-outlined ${MIRRORED.has(name) ? "rtl:-scale-x-100" : ""} ${className}`}
        >
            {name}
        </span>
    );
}
