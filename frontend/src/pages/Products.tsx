import type { Brand, Category, Product } from "../types/models";
import type { ListState } from "../types/ui";
import { getErrorMessage } from "../lib/errors";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../lib/api";
import ProductCard from "../components/ProductCard";
import FilterSection from "../components/FilterSection";
import Icon from "../components/Icon";
import Stars from "../components/Stars";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { formatPrice } from "../lib/format";
import { useT } from "../context/LocaleContext";

const SORT_OPTIONS = [
    { label: "newest_first", value: "-createdAt" },
    { label: "price_low_to_high_2", value: "price" },
    { label: "price_high_to_low_2", value: "-price" },
    { label: "top_rated", value: "-averageRating" },
    { label: "best_selling", value: "-soldItems" },
];

const PAGE_SIZE = 12;
const MAX_PRICE = 5000;

/** Renders 1…n page numbers with an ellipsis when the range is long. */
const buildPageList = (current: number, total: number): (number | string)[] => {
    if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
    if (current <= 3) return [1, 2, 3, "…", total];
    if (current >= total - 2) return [1, "…", total - 2, total - 1, total];
    return [1, "…", current, "…", total];
};

export default function Products() {
    const t = useT();
    const [searchParams, setSearchParams] = useSearchParams();
    const [categories, setCategories] = useState<Category[]>([]);
    const [brands, setBrands] = useState<Brand[]>([]);
    const [state, setState] = useState<ListState<Product>>({
        items: [],
        meta: null,
        loading: true,
        error: null,
    });

    const query = useMemo(
        () => ({
            page: searchParams.get("page") ?? 1,
            limit: PAGE_SIZE,
            category: searchParams.get("category") ?? undefined,
            brand: searchParams.get("brand") ?? undefined,
            keyword: searchParams.get("keyword") ?? undefined,
            sort: searchParams.get("sort") ?? "-createdAt",
            maxPrice: searchParams.get("maxPrice") ?? undefined,
            minRating: searchParams.get("minRating") ?? undefined,
        }),
        [searchParams]
    );

    useEffect(() => {
        api.categories().then(setCategories).catch(() => setCategories([]));
        api.brands().then(setBrands).catch(() => setBrands([]));
    }, []);

    useEffect(() => {
        let active = true;
        setState((current) => ({ ...current, loading: true, error: null }));

        api.products(query)
            .then(({ items, meta }) => {
                if (active) setState({ items, meta, loading: false, error: null });
            })
            .catch((error: unknown) => {
                if (active)
                    setState({ items: [], meta: null, loading: false, error: getErrorMessage(error) });
            });

        return () => {
            active = false;
        };
    }, [query]);

    const patchParams = (patch: Record<string, string | number | undefined>, keepPage = false) => {
        const next = new URLSearchParams(searchParams);
        Object.entries(patch).forEach(([key, value]) => {
            if (value === undefined || value === null || value === "") next.delete(key);
            else next.set(key, String(value));
        });
        if (!keepPage) next.delete("page");
        setSearchParams(next);
    };

    /** Checkbox lists send a comma separated list — the API turns it into $in. */
    const toggleInList = (key: string, id: string) => {
        const selected = (searchParams.get(key) ?? "").split(",").filter(Boolean);
        const next = selected.includes(id)
            ? selected.filter((item) => item !== id)
            : [...selected, id];
        patchParams({ [key]: next.join(",") });
    };

    const isSelected = (key: string, id: string): boolean => (searchParams.get(key) ?? "").split(",").includes(id);

    const totalPages = state.meta?.totalPages ?? 1;
    const currentPage = Number(state.meta?.page ?? 1);
    const maxPrice = Number(query.maxPrice ?? MAX_PRICE);

    return (
        <main className="pt-[100px] max-w-max-width mx-auto px-margin">
            <header className="mb-stack-lg">
                <h1 className="font-display-lg text-display-lg mb-stack-sm">{t("all_objects")}</h1>
                <p className="text-secondary max-w-xl">
                    
                    {t("curated_functional_art_for_the_contemporary_livi")}
                </p>
            </header>

            <div className="flex flex-col md:flex-row gap-gutter">
                {/* Sidebar Filters */}
                <aside className="w-full md:w-64 shrink-0 space-y-stack-lg">
                    <FilterSection title={t("category")}>
                        {categories.map((category) => (
                            <label className="flex items-center gap-3 cursor-pointer group" key={category._id}>
                                <input
                                    checked={isSelected("category", category._id)}
                                    className="w-4 h-4 border-outline-variant accent-[var(--c-primary)]"
                                    onChange={() => toggleInList("category", category._id)}
                                    type="checkbox"
                                />
                                <span
                                    className={`text-body-main transition-colors ${
                                        isSelected("category", category._id)
                                            ? "text-primary"
                                            : "text-secondary group-hover:text-primary"
                                    }`}
                                >
                                    {category.name}
                                    {category.productsCount !== undefined && ` (${category.productsCount})`}
                                </span>
                            </label>
                        ))}
                    </FilterSection>

                    <FilterSection title={t("price_range")}>
                        <input
                            className="mb-2"
                            max={MAX_PRICE}
                            min={100}
                            onChange={(event) => patchParams({ maxPrice: event.target.value })}
                            step={50}
                            type="range"
                            value={maxPrice}
                        />
                        <div className="flex justify-between text-label-micro text-secondary">
                            <span>{formatPrice(0)}</span>
                            <span>
                                {formatPrice(maxPrice)}
                                {maxPrice >= MAX_PRICE ? "+" : ""}
                            </span>
                        </div>
                    </FilterSection>

                    <FilterSection title={t("rating")}>
                        {[4, 3, 2].map((rating) => (
                            <button
                                className={`flex items-center gap-2 transition-colors ${
                                    String(query.minRating) === String(rating)
                                        ? "text-primary"
                                        : "text-secondary hover:text-primary"
                                }`}
                                key={rating}
                                onClick={() =>
                                    patchParams({
                                        minRating: String(query.minRating) === String(rating) ? "" : rating,
                                    })
                                }
                                type="button"
                            >
                                <Stars value={rating} />
                                <span className="text-label-micro">{t("up")}</span>
                            </button>
                        ))}
                    </FilterSection>

                    <FilterSection title={t("brands")}>
                        {brands.map((brand) => (
                            <label className="flex items-center gap-3 cursor-pointer" key={brand._id}>
                                <input
                                    checked={isSelected("brand", brand._id)}
                                    className="w-4 h-4 border-outline-variant accent-[var(--c-primary)]"
                                    onChange={() => toggleInList("brand", brand._id)}
                                    type="checkbox"
                                />
                                <span
                                    className={`text-body-main ${
                                        isSelected("brand", brand._id) ? "text-primary" : "text-secondary"
                                    }`}
                                >
                                    {brand.name}
                                    {brand.productsCount !== undefined && ` (${brand.productsCount})`}
                                </span>
                            </label>
                        ))}
                    </FilterSection>
                </aside>

                {/* Product Display Area */}
                <div className="flex-1">
                    <div className="flex justify-between items-end mb-stack-lg border-b border-outline-variant pb-4">
                        <span className="text-label-micro text-secondary uppercase tracking-widest">
                            {state.meta ? `Showing ${state.meta.total} Products` : "Loading"}
                        </span>
                        <div className="flex items-center gap-4">
                            <span className="text-label-micro text-secondary uppercase tracking-widest">{t("sort_by")}</span>
                            <select
                                className="bg-transparent border-none focus:outline-none text-body-main font-medium cursor-pointer p-0 text-primary"
                                onChange={(event) => patchParams({ sort: event.target.value })}
                                value={query.sort}
                            >
                                {SORT_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {t(option.label)}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {state.loading && <Loading label={t("loading_objects")} />}
                    {state.error && <ErrorState message={state.error} />}

                    {!state.loading && !state.error && state.items.length === 0 && (
                        <EmptyState
                            description="Try a different category or widen the price range."
                            title={t("nothing_matches_these_filters")}
                        />
                    )}

                    {!state.loading && state.items.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter">
                            {state.items.map((product) => (
                                <ProductCard key={product._id} product={product} />
                            ))}
                        </div>
                    )}

                    {totalPages > 1 && (
                        <div className="mt-section-v-rhythm flex justify-center items-center gap-4 border-t border-outline-variant pt-8">
                            <button
                                className="text-secondary hover:text-primary transition-colors disabled:opacity-30"
                                disabled={currentPage <= 1}
                                onClick={() => patchParams({ page: currentPage - 1 }, true)}
                                type="button"
                            >
                                <Icon name="chevron_left" />
                            </button>

                            <div className="flex gap-2">
                                {buildPageList(currentPage, totalPages).map((page, index) =>
                                    page === "…" ? (
                                        <span className="flex items-center px-2" key={`gap-${index}`}>
                                            …
                                        </span>
                                    ) : (
                                        <button
                                            className={`w-10 h-10 flex items-center justify-center border font-body-main transition-colors ${
                                                page === currentPage
                                                    ? "border-primary text-primary"
                                                    : "border-outline-variant text-secondary hover:border-primary hover:text-primary"
                                            }`}
                                            key={page}
                                            onClick={() => patchParams({ page }, true)}
                                            type="button"
                                        >
                                            {page}
                                        </button>
                                    )
                                )}
                            </div>

                            <button
                                className="text-secondary hover:text-primary transition-colors disabled:opacity-30"
                                disabled={currentPage >= totalPages}
                                onClick={() => patchParams({ page: currentPage + 1 }, true)}
                                type="button"
                            >
                                <Icon name="chevron_right" />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}
