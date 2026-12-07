import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../lib/api";
import { getErrorMessage } from "../lib/errors";
import { formatPrice } from "../lib/format";
import type { Product, SearchFacets } from "../types/models";
import { ErrorState, Loading } from "../components/Feedback";
import ProductCard from "../components/ProductCard";
import Icon from "../components/Icon";
import { useT } from "../context/LocaleContext";

const SORTS = [
    { value: "relevance", label: "relevance" },
    { value: "newest", label: "newest" },
    { value: "price_asc", label: "price_low_to_high" },
    { value: "price_desc", label: "price_high_to_low" },
    { value: "rating", label: "rating" },
    { value: "bestselling", label: "best_selling_2" },
];

const emptyFacets: SearchFacets = { categories: [], brands: [] };

export default function SearchResults() {
    const t = useT();
    const [params, setParams] = useSearchParams();

    const keyword = params.get("keyword") ?? "";
    const category = params.get("category") ?? "";
    const brand = params.get("brand") ?? "";
    const minRating = params.get("minRating") ?? "";
    const inStock = params.get("inStock") === "true";
    const sort = params.get("sort") ?? "relevance";
    const maxPrice = params.get("maxPrice") ?? "";

    const [products, setProducts] = useState<Product[]>([]);
    const [facets, setFacets] = useState<SearchFacets>(emptyFacets);
    const [range, setRange] = useState({ min: 0, max: 0 });
    const [total, setTotal] = useState(0);
    const [state, setState] = useState({ loading: true, error: null as string | null });

    useEffect(() => {
        setState({ loading: true, error: null });

        const query: Record<string, string | number | boolean> = { limit: 24, sort };
        if (keyword) query.keyword = keyword;
        if (category) query.category = category;
        if (brand) query.brand = brand;
        if (minRating) query.minRating = Number(minRating);
        if (maxPrice) query.maxPrice = Number(maxPrice);
        if (inStock) query.inStock = true;

        api.search(query)
            .then((response) => {
                setProducts(response.data ?? []);
                setFacets(response.facets ?? emptyFacets);
                setRange(response.priceRange ?? { min: 0, max: 0 });
                setTotal(response.meta?.total ?? 0);
                setState({ loading: false, error: null });
            })
            .catch((error: unknown) => setState({ loading: false, error: getErrorMessage(error) }));
    }, [keyword, category, brand, minRating, maxPrice, inStock, sort]);

    const setParam = (key: string, value: string | null) => {
        const next = new URLSearchParams(params);
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
        setParams(next);
    };

    /** Chips mirror every active filter so nothing is silently narrowing results. */
    const chips = useMemo(() => {
        const active: Array<{ key: string; label: string }> = [];
        const categoryName = facets.categories.find((facet) => facet._id === category)?.name;
        const brandName = facets.brands.find((facet) => facet._id === brand)?.name;

        if (category) active.push({ key: "category", label: `Category: ${categoryName ?? "selected"}` });
        if (brand) active.push({ key: "brand", label: `Brand: ${brandName ?? "selected"}` });
        if (minRating) active.push({ key: "minRating", label: `${minRating}★ and up` });
        if (maxPrice) active.push({ key: "maxPrice", label: `Under ${formatPrice(Number(maxPrice))}` });
        if (inStock) active.push({ key: "inStock", label: t("in_stock") });

        return active;
    }, [category, brand, minRating, maxPrice, inStock, facets]);

    const clearAll = () => {
        const next = new URLSearchParams();
        if (keyword) next.set("keyword", keyword);
        setParams(next);
    };

    /** The narrowest filter is the one most worth suggesting the shopper drop. */
    const narrowest = chips[chips.length - 1];

    const FacetGroup = ({
        title,
        paramKey,
        options,
    }: {
        title: string;
        paramKey: string;
        options: Array<{ _id: string; name: string; count: number }>;
    }) => {
        if (options.length === 0) return null;
        const current = params.get(paramKey);

        return (
            <div className="pt-6 border-t border-outline-variant first:pt-0 first:border-0">
                <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-4">
                    {title}
                </h3>
                <ul className="space-y-3">
                    {options.map((option) => {
                        const checked = current === option._id;
                        return (
                            <li key={option._id}>
                                <button
                                    className="flex items-center cursor-pointer group w-full text-start"
                                    onClick={() => setParam(paramKey, checked ? null : option._id)}
                                    type="button"
                                >
                                    <span
                                        className={`w-4 h-4 border flex items-center justify-center me-3 transition-colors ${
                                            checked
                                                ? "bg-primary border-primary text-on-primary"
                                                : "border-outline-variant group-hover:border-primary"
                                        }`}
                                    >
                                        {checked && <Icon className="!text-[14px]" name="check" />}
                                    </span>
                                    <span
                                        className={`font-body-main text-body-main ${
                                            checked ? "text-primary" : "text-secondary"
                                        }`}
                                    >
                                        {option.name} ({option.count})
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </div>
        );
    };

    return (
        <main className="w-full max-w-max-width mx-auto px-margin pt-[120px] pb-section-v-rhythm">
            <header className="mb-stack-lg pb-stack-md border-b border-outline-variant">
                <h1 className="font-display-lg text-display-lg text-primary uppercase mb-2">
                    {keyword ? keyword : "All products"}
                </h1>
                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                    {state.loading ? "Searching…" : `${total} result${total === 1 ? "" : "s"}`}
                </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter">
                <aside className="md:col-span-3 space-y-6 md:border-e border-outline-variant md:pe-8">
                    <FacetGroup options={facets.categories} paramKey="category" title={t("category")} />
                    <FacetGroup options={facets.brands} paramKey="brand" title={t("brand")} />

                    {range.max > 0 && (
                        <div className="pt-6 border-t border-outline-variant">
                            <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-4">
                                
                                {t("max_price")}
                            </h3>
                            <input
                                className="w-full accent-[var(--c-primary)]"
                                max={range.max}
                                min={range.min}
                                onChange={(event) => setParam("maxPrice", event.target.value)}
                                type="range"
                                value={maxPrice || range.max}
                            />
                            <div className="flex justify-between font-label-micro text-label-micro text-secondary mt-2">
                                <span>{formatPrice(range.min)}</span>
                                <span>{formatPrice(Number(maxPrice) || range.max)}</span>
                            </div>
                        </div>
                    )}

                    <div className="pt-6 border-t border-outline-variant">
                        <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-4">
                            
                            {t("minimum_rating")}
                        </h3>
                        <div className="flex gap-2">
                            {[4, 3, 2].map((rating) => {
                                const active = minRating === String(rating);
                                return (
                                    <button
                                        className={`px-3 py-2 border font-label-micro text-label-micro transition-colors ${
                                            active
                                                ? "border-primary bg-primary text-on-primary"
                                                : "border-outline-variant text-secondary hover:border-primary"
                                        }`}
                                        key={rating}
                                        onClick={() =>
                                            setParam("minRating", active ? null : String(rating))
                                        }
                                        type="button"
                                    >
                                        {rating}★+
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="pt-6 border-t border-outline-variant flex items-center justify-between">
                        <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-primary">
                            
                            {t("in_stock_only")}
                        </h3>
                        <input
                            checked={inStock}
                            className="w-5 h-5 accent-[var(--c-primary)]"
                            onChange={(event) => setParam("inStock", event.target.checked ? "true" : null)}
                            type="checkbox"
                        />
                    </div>
                </aside>

                <div className="md:col-span-9">
                    <div className="flex flex-wrap items-center justify-between gap-4 mb-stack-lg">
                        <div className="flex flex-wrap gap-2 items-center">
                            {chips.map((chip) => (
                                <span
                                    className="inline-flex items-center gap-2 border border-outline-variant px-3 py-1 bg-surface-container-low font-label-micro text-label-micro text-primary"
                                    key={chip.key}
                                >
                                    {chip.label}
                                    <button
                                        aria-label={`Remove ${chip.label}`}
                                        className="hover:opacity-60 flex items-center"
                                        onClick={() => setParam(chip.key, null)}
                                        type="button"
                                    >
                                        <Icon className="!text-[14px]" name="close" />
                                    </button>
                                </span>
                            ))}
                            {chips.length > 0 && (
                                <button
                                    className="font-label-micro text-label-micro text-secondary hover:text-primary underline underline-offset-4 ms-2"
                                    onClick={clearAll}
                                    type="button"
                                >
                                    
                                    {t("clear_all")}
                                </button>
                            )}
                        </div>

                        <select
                            className="h-10 px-3 border border-outline-variant bg-transparent font-body-main text-body-main focus:outline-none focus:border-primary"
                            onChange={(event) => setParam("sort", event.target.value)}
                            value={sort}
                        >
                            {SORTS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {t(option.label)}
                                </option>
                            ))}
                        </select>
                    </div>

                    {state.loading ? (
                        <Loading label={t("searching")} />
                    ) : state.error ? (
                        <ErrorState message={state.error} />
                    ) : products.length === 0 ? (
                        <div className="py-section-v-rhythm border border-dashed border-outline-variant text-center">
                            <p className="font-display-md text-[24px] text-primary mb-stack-sm uppercase">
                                
                                {t("no_matches")}
                            </p>
                            <p className="font-body-main text-secondary mb-stack-md">
                                {narrowest
                                    ? `Try removing "${narrowest.label}" — it is the narrowest filter applied.`
                                    : "Try a different term."}
                            </p>
                            {narrowest && (
                                <button
                                    className="font-button-text text-button-text uppercase tracking-widest border-b border-primary pb-1"
                                    onClick={() => setParam(narrowest.key, null)}
                                    type="button"
                                >
                                    
                                    {t("remove_that_filter")}
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {products.map((product) => (
                                <ProductCard key={product._id} product={product} />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}
