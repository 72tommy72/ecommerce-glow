import type { StoredImage } from "../types/models";

const CURRENCY = import.meta.env.VITE_CURRENCY ?? "EGP";

/**
 * These run outside React too (sorting, exports), so the locale is read from
 * the document rather than a hook. `LocaleProvider` writes `lang` before it
 * renders, so any component re-rendering for a locale change reads the new
 * value here.
 *
 * Arabic keeps Western digits: Egyptian storefronts price in them, and mixing
 * numeral systems across a single cart reads worse than staying consistent.
 */
const tag = (): string =>
    typeof document !== "undefined" && document.documentElement.lang === "ar"
        ? "ar-EG-u-nu-latn"
        : "en-US";

/** Editorial price formatting — no cents noise on round numbers. */
export const formatPrice = (value?: number | null): string => {
    const amount = Number(value ?? 0);
    return new Intl.NumberFormat(tag(), {
        style: "currency",
        currency: CURRENCY,
        minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
    }).format(amount);
};

export const formatDate = (value?: string | number | Date | null): string => {
    if (!value) return "—";
    return new Intl.DateTimeFormat(tag(), {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(new Date(value));
};

interface ImageBearing {
    defaultImage?: StoredImage;
    images?: StoredImage[];
}

/**
 * A 4:5 monochrome placeholder, inlined as a data URI so it needs no network
 * request and cannot itself 404.
 *
 * This matters more than it looks: `<img src="">` does not render "nothing",
 * it makes the browser re-request the current page and draw a broken-image
 * icon, which is how an unconfigured Cloudinary or a product saved without a
 * photo turns into a page of grey boxes with torn-paper glyphs.
 */
const placeholderSvg = (field: string, ink: string): string =>
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
            <rect width="400" height="500" fill="${field}"/>
            <path d="M150 210h100v80H150z" fill="none" stroke="${ink}" stroke-width="2"/>
            <circle cx="178" cy="236" r="10" fill="none" stroke="${ink}" stroke-width="2"/>
            <path d="M150 274l32-28 26 22 20-16 22 22" fill="none" stroke="${ink}" stroke-width="2"/>
        </svg>`.replace(/\s+/g, " ")
    );

/**
 * A document inside a `data:` URL is its own isolated document: it cannot see
 * the page's custom properties, so `var(--c-…)` here would resolve to nothing
 * and paint the shape black. The two palettes are therefore written out as
 * literals and chosen at call time.
 */
const PLACEHOLDER_DARK = placeholderSvg("#201f1f", "#8e9192");
const PLACEHOLDER_LIGHT = placeholderSvg("#f1edec", "#c4c7c7");

/** Matches whichever palette the document is currently showing. */
export const placeholderImage = (): string =>
    typeof document !== "undefined" && document.documentElement.dataset.theme === "light"
        ? PLACEHOLDER_LIGHT
        : PLACEHOLDER_DARK;

/** Kept for callers that need a constant; defaults to the dark palette. */
export const PLACEHOLDER_IMAGE = PLACEHOLDER_DARK;

/**
 * Resolves a product's image.
 *
 * `fallback` is overridable because callers that chain (`productImage(a) ||
 * somethingElse`) need the empty case to stay falsy — with a placeholder
 * baked in unconditionally the chain can never reach its second option.
 */
export const productImage = (
    product?: ImageBearing | string | null,
    fallback: string = placeholderImage()
): string => {
    if (!product || typeof product === "string") return fallback;
    return product.defaultImage?.url ?? product.images?.[0]?.url ?? fallback;
};

/**
 * Mongo references arrive either as a plain id or as the populated document,
 * so every read has to narrow the union first.
 */
export const idOf = (reference?: string | { _id: string } | null): string =>
    typeof reference === "string" ? reference : (reference?._id ?? "");

export const objectOf = <T extends object>(reference?: string | T | null): T | undefined =>
    reference && typeof reference !== "string" ? reference : undefined;
