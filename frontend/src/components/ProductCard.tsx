import { Link } from "react-router-dom";
import { formatPrice, productImage } from "../lib/format";
import { useT } from "../context/LocaleContext";
import type { Brand, Product } from "../types/models";

const isNewArrival = (product: Product): boolean => {
    if (!product?.createdAt) return false;
    const age = Date.now() - new Date(product.createdAt).getTime();
    return age < 30 * 24 * 60 * 60 * 1000;
};

const brandName = (product: Product): string | undefined => {
    const { brand } = product;
    if (!brand || typeof brand === "string") return undefined;
    return (brand as Brand).name;
};

/** The card shows one line under the name; the brand reads better than the id. */
const subtitle = (product: Product): string | undefined => {
    const brand = brandName(product);
    if (brand) return brand;
    const { category } = product;
    return category && typeof category !== "string" ? category.name : undefined;
};

/** Catalogue card — 4:5 image, optional badge, name, brand, price. */
export default function ProductCard({ product }: { product: Product }) {
    // Subscribing here is not only about the badge: it makes the card
    // re-render on a locale change so its price is re-formatted too.
    const t = useT();
    const badge = product.discount ? t("sale") : isNewArrival(product) ? t("new_arrival") : null;

    return (
        <Link className="group cursor-pointer block" to={`/product/${product._id}`}>
            {/* Borderless: the photograph provides its own edge. */}
            <div className="hover-zoom aspect-4-5 bg-[var(--c-surface-container)] overflow-hidden mb-stack-md relative">
                {badge && (
                    <span className="badge-premium absolute top-4 start-4 z-10">{badge}</span>
                )}
                <img
                    alt={product.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    src={productImage(product)}
                />

                {/* Quick action appears on hover, and on keyboard focus so it is
                    not pointer-only. Hidden from assistive tech because the whole
                    card is already one link to the same place. */}
                <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 group-focus-visible:translate-y-0 transition-transform duration-500 bg-primary text-on-primary text-center py-3 font-button-text text-button-text uppercase motion-reduce:transition-none"
                >
                    {t("view")}
                </span>
            </div>

            <div className="flex justify-between items-start gap-stack-md">
                <div className="min-w-0">
                    <h3 className="font-body-main text-body-main text-primary truncate">
                        {product.name}
                    </h3>
                    {subtitle(product) && (
                        <p className="font-label-micro text-label-micro text-secondary uppercase tracking-[0.14em] mt-1 truncate">
                            {subtitle(product)}
                        </p>
                    )}
                </div>
                <span className="font-body-main text-body-main text-primary whitespace-nowrap">
                    {formatPrice(product.finalPrice ?? product.price)}
                </span>
            </div>
        </Link>
    );
}
