import Icon from "./Icon";
import { useT } from "../context/LocaleContext";

interface QuantityStepperProps {
    value: number;
    onChange: (next: number) => void;
    min?: number;
    max?: number;
}

/** Hairline stepper used on the product page and in the bag. */
export default function QuantityStepper({
    value,
    onChange,
    min = 1,
    max = 99,
}: QuantityStepperProps) {
    const t = useT();
    const update = (next: number): void => {
        if (next < min || next > max) return;
        onChange(next);
    };

    return (
        <div className="inline-flex items-center border border-outline-variant">
            <button
                aria-label={t("decrease_quantity")}
                className="px-4 py-3 text-primary disabled:opacity-30"
                disabled={value <= min}
                onClick={() => update(value - 1)}
                type="button"
            >
                <Icon className="!text-[16px]" name="remove" />
            </button>
            <span className="font-label-micro text-label-micro w-8 text-center">{value}</span>
            <button
                aria-label={t("increase_quantity")}
                className="px-4 py-3 text-primary disabled:opacity-30"
                disabled={value >= max}
                onClick={() => update(value + 1)}
                type="button"
            >
                <Icon className="!text-[16px]" name="add" />
            </button>
        </div>
    );
}
