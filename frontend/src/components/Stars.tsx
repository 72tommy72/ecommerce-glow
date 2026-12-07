const FILLED = { fontVariationSettings: "'FILL' 1" } as const;

interface StarsProps {
    value?: number;
    size?: number;
    className?: string;
}

/**
 * Monochrome rating display. Filled stars use the FILL axis of the
 * variable icon font, exactly like the exported markup.
 */
export default function Stars({ value = 0, size = 16, className = "" }: StarsProps) {
    const rating = Number(value) || 0;

    return (
        <span className={`inline-flex items-center text-primary ${className}`}>
            {[1, 2, 3, 4, 5].map((position) => {
                const isFilled = rating >= position;
                const isHalf = !isFilled && rating >= position - 0.5;

                return (
                    <span
                        className={`material-symbols-outlined ${
                            isFilled || isHalf ? "text-primary" : "text-outline-variant"
                        }`}
                        key={position}
                        style={{ fontSize: `${size}px`, ...(isFilled ? FILLED : {}) }}
                    >
                        {isHalf ? "star_half" : "star"}
                    </span>
                );
            })}
        </span>
    );
}
