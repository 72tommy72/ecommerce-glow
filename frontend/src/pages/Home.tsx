import type { Category, Product } from "../types/models";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";
import { formatPrice, productImage } from "../lib/format";
import { useT } from "../context/LocaleContext";
import ProductCard from "../components/ProductCard";
import Icon from "../components/Icon";

const MARQUEE_WORDS = ["Refined Living", "Minimal Form", "Honest Materials", "Timeless Utility"];

/** Small caps label with the champagne rule under it — the section signature. */
function SectionLabel({ children }: { children: React.ReactNode }) {
    return (
        <span className="accent-rule font-label-micro text-label-micro uppercase tracking-[0.18em] text-secondary">
            {children}
        </span>
    );
}

function SectionHead({
    label,
    title,
    href,
    linkText,
}: {
    label: string;
    title: string;
    href?: string;
    linkText?: string;
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-stack-md mb-stack-lg">
            <div className="flex flex-col gap-stack-sm">
                <SectionLabel>{label}</SectionLabel>
                <h2 className="font-display-md text-display-md text-primary">{title}</h2>
            </div>
            {href && linkText && (
                <Link
                    className="group flex items-center gap-2 font-button-text text-button-text uppercase text-secondary hover:text-primary transition-colors"
                    to={href}
                >
                    {linkText}
                    <Icon
                        className="!text-[18px] ltr:group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform"
                        name="arrow_forward"
                    />
                </Link>
            )}
        </div>
    );
}

export default function Home() {
    const t = useT();
    const [categories, setCategories] = useState<Category[]>([]);
    const [newest, setNewest] = useState<Product[]>([]);
    const [bestSellers, setBestSellers] = useState<Product[]>([]);
    const [season, setSeason] = useState<Product[]>([]);
    const [email, setEmail] = useState("");
    const [signedUp, setSignedUp] = useState(false);

    useEffect(() => {
        let active = true;

        // `soldItems` and `createdAt` are both indexed, so these three reads are
        // cheap and need no endpoint the API does not already expose.
        Promise.all([
            api.categories().catch(() => []),
            api.products({ limit: 8, sort: "-createdAt" }).catch(() => ({ items: [] })),
            api.products({ limit: 4, sort: "-soldItems" }).catch(() => ({ items: [] })),
            api.products({ limit: 6, sort: "-price" }).catch(() => ({ items: [] })),
        ]).then(([categoryList, fresh, sold, priciest]) => {
            if (!active) return;
            setCategories(categoryList.slice(0, 6));
            setNewest(fresh.items ?? []);
            setBestSellers(sold.items ?? []);
            setSeason(priciest.items ?? []);
        });

        return () => {
            active = false;
        };
    }, []);

    /**
     * A full-bleed placeholder makes a worse hero than no hero at all, so this
     * one stays empty until there is a real photograph to show.
     */
    const heroImage = productImage(newest[0], "") || categories[0]?.image?.url;
    const campaign = newest[1] ?? bestSellers[0];
    const campaignImage = productImage(campaign, "");
    const gallery = [...newest, ...bestSellers].slice(0, 6);

    return (
        <>
            {/* ── Hero ─────────────────────────────────────────────────────── */}
            <section className="relative min-h-[92vh] flex items-end overflow-hidden">
                <div className="absolute inset-0 z-0">
                    <div
                        className="w-full h-full bg-cover bg-center"
                        style={heroImage ? { backgroundImage: `url('${heroImage}')` } : undefined}
                    />
                    {/* A wash, not a scrim: the photograph stays the subject. */}
                    <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent" />
                </div>

                <div className="relative z-10 w-full max-w-max-width mx-auto px-margin pb-section-v-rhythm rise">
                    <SectionLabel>{t("new_collection")}</SectionLabel>
                    <h1 className="font-display-lg text-display-lg text-primary mt-stack-md mb-stack-lg max-w-3xl">
                        {t("the_art_of_living")}
                    </h1>
                    <div className="flex flex-wrap gap-stack-md">
                        <Link
                            className="bg-primary text-on-primary px-10 py-4 font-button-text text-button-text uppercase hover:opacity-90 transition-opacity"
                            to="/products"
                        >
                            {t("shop_the_collection")}
                        </Link>
                        <Link
                            className="border border-primary text-primary px-10 py-4 font-button-text text-button-text uppercase hover:bg-primary hover:text-on-primary transition-colors"
                            to="/journal"
                        >
                            {t("read_the_journal")}
                        </Link>
                    </div>
                </div>
            </section>

            {/* ── New collection ───────────────────────────────────────────── */}
            <section className="py-section-v-rhythm px-margin max-w-max-width mx-auto">
                <SectionHead
                    href="/products?sort=newest"
                    label={t("just_arrived")}
                    linkText={t("view_all")}
                    title={t("new_collection")}
                />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-gutter gap-y-stack-lg">
                    {newest.slice(0, 4).map((product) => (
                        <ProductCard key={product._id} product={product} />
                    ))}
                </div>
            </section>

            {/* ── Editorial campaign ───────────────────────────────────────── */}
            {campaign && (
                <section className="grid grid-cols-1 lg:grid-cols-2 items-stretch">
                    <div className="hover-zoom overflow-hidden bg-surface-container aspect-[4/5] lg:aspect-auto lg:min-h-[70vh]">
                        <img
                            alt={campaign.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                            src={campaignImage || productImage(campaign)}
                        />
                    </div>
                    <div className="flex flex-col justify-center px-margin py-section-v-rhythm bg-surface-container-low">
                        <SectionLabel>{t("editorial")}</SectionLabel>
                        <h2 className="font-display-lg text-display-lg text-primary mt-stack-md mb-stack-md max-w-md">
                            {t("made_to_be_repaired")}
                        </h2>
                        <p className="font-body-main text-body-main text-secondary max-w-md mb-stack-lg leading-relaxed">
                            {t("we_design_for_the_second_decade_of_ownership")}
                        </p>
                        <Link
                            className="w-fit border-b border-primary pb-1 font-button-text text-button-text uppercase text-primary hover:border-accent transition-colors"
                            to={`/product/${campaign._id}`}
                        >
                            {t("discover")}
                        </Link>
                    </div>
                </section>
            )}

            {/* ── Best sellers ─────────────────────────────────────────────── */}
            <section className="py-section-v-rhythm px-margin max-w-max-width mx-auto">
                <SectionHead
                    href="/products?sort=bestselling"
                    label={t("most_wanted")}
                    linkText={t("view_all")}
                    title={t("best_sellers")}
                />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-gutter gap-y-stack-lg">
                    {bestSellers.map((product) => (
                        <ProductCard key={product._id} product={product} />
                    ))}
                </div>
            </section>

            {/* ── Featured categories ──────────────────────────────────────── */}
            <section className="py-section-v-rhythm px-margin max-w-max-width mx-auto border-t border-outline-variant">
                <SectionHead label={t("explore")} title={t("featured_categories")} />
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-gutter">
                    {categories.slice(0, 3).map((category) => (
                        <Link
                            className="group hover-zoom block overflow-hidden"
                            key={category._id}
                            to={`/products?category=${category._id}`}
                        >
                            <div className="aspect-[4/5] bg-surface-container overflow-hidden">
                                <img
                                    alt={category.name}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    src={category.image?.url ?? productImage(null)}
                                />
                            </div>
                            <div className="pt-stack-md flex items-baseline justify-between gap-4">
                                <h3 className="font-display-md text-[22px] text-primary">{category.name}</h3>
                                <span className="font-label-micro text-label-micro uppercase tracking-[0.14em] text-secondary group-hover:text-primary transition-colors">
                                    {t("shop")}
                                </span>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            {/* ── Season collection ────────────────────────────────────────── */}
            {season.length > 0 && (
                <section className="py-section-v-rhythm bg-surface-container-low">
                    <div className="px-margin max-w-max-width mx-auto">
                        <SectionHead
                            href="/products"
                            label={t("the_season")}
                            linkText={t("view_all")}
                            title={t("season_collection")}
                        />
                    </div>
                    {/* Horizontal scroll keeps the row editorial instead of paginating it. */}
                    <div className="flex gap-gutter overflow-x-auto px-margin pb-stack-md snap-x">
                        {season.map((product) => (
                            <Link
                                className="group hover-zoom shrink-0 w-[68vw] sm:w-[38vw] lg:w-[24vw] snap-start"
                                key={product._id}
                                to={`/product/${product._id}`}
                            >
                                <div className="aspect-[4/5] bg-surface-container overflow-hidden">
                                    <img
                                        alt={product.name}
                                        className="w-full h-full object-cover"
                                        loading="lazy"
                                        src={productImage(product)}
                                    />
                                </div>
                                <div className="pt-stack-md">
                                    <p className="font-body-main text-body-main text-primary">{product.name}</p>
                                    <p className="font-label-micro text-label-micro text-secondary mt-1">
                                        {formatPrice(product.finalPrice ?? product.price)}
                                    </p>
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>
            )}

            {/* ── Marquee ──────────────────────────────────────────────────── */}
            <section aria-hidden="true" className="py-stack-lg bg-primary overflow-hidden">
                {/* The keyframe travels exactly -50%, so the list must be
                    duplicated exactly once for the loop to be seamless. */}
                <div className="flex gap-stack-lg whitespace-nowrap animate-[marquee_38s_linear_infinite] motion-reduce:animate-none">
                    {[...MARQUEE_WORDS, ...MARQUEE_WORDS].map((word, index) => (
                        <span
                            className="font-display-md text-display-md text-on-primary opacity-90"
                            key={`${word}-${index}`}
                        >
                            {word} <span className="text-accent-fill">·</span>
                        </span>
                    ))}
                </div>
            </section>

            {/* ── Gallery ──────────────────────────────────────────────────── */}
            {gallery.length > 0 && (
                <section className="py-section-v-rhythm px-margin max-w-max-width mx-auto">
                    <SectionHead label="@studio" title={t("from_the_studio")} />
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                        {gallery.map((product, index) => (
                            <Link
                                className="hover-zoom aspect-square overflow-hidden bg-surface-container"
                                key={`${product._id}-${index}`}
                                to={`/product/${product._id}`}
                            >
                                <img
                                    alt={product.name}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    src={productImage(product)}
                                />
                            </Link>
                        ))}
                    </div>
                </section>
            )}

            {/* ── Newsletter ───────────────────────────────────────────────── */}
            <section className="py-section-v-rhythm px-margin border-t border-outline-variant">
                <div className="max-w-xl mx-auto text-center">
                    <SectionLabel>{t("newsletter")}</SectionLabel>
                    <h2 className="font-display-md text-display-md text-primary mt-stack-md mb-stack-sm">
                        {t("first_look_at_every_release")}
                    </h2>
                    <p className="font-body-main text-body-main text-secondary mb-stack-lg">
                        {t("one_letter_a_month_no_noise")}
                    </p>

                    {signedUp ? (
                        <p className="font-button-text text-button-text uppercase text-primary">
                            {t("thank_you_for_subscribing")}
                        </p>
                    ) : (
                        <form
                            className="flex flex-col sm:flex-row gap-stack-sm"
                            onSubmit={(event) => {
                                event.preventDefault();
                                // No subscriber endpoint exists yet; the field is
                                // acknowledged locally rather than pretending to send.
                                if (email.trim()) setSignedUp(true);
                            }}
                        >
                            <label className="sr-only" htmlFor="newsletter-email">
                                {t("email_address")}
                            </label>
                            <input
                                className="flex-1 h-14 px-4 bg-transparent border border-outline-variant text-primary font-body-main focus:outline-none focus:border-primary"
                                id="newsletter-email"
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder={t("name_example_com")}
                                required
                                type="email"
                                value={email}
                            />
                            <button
                                className="h-14 px-10 bg-primary text-on-primary font-button-text text-button-text uppercase hover:opacity-90 transition-opacity"
                                type="submit"
                            >
                                {t("subscribe")}
                            </button>
                        </form>
                    )}
                </div>
            </section>
        </>
    );
}
