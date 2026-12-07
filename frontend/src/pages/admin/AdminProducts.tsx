import type { Brand, Category, Product } from "../../types/models";
import type { ListState } from "../../types/ui";
import { getErrorMessage } from "../../lib/errors";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api, { adminApi } from "../../lib/api";
import { formatPrice, productImage } from "../../lib/format";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import Stars from "../../components/Stars";
import { useT } from "../../context/LocaleContext";

const PAGE_SIZE = 10;

export default function AdminProducts() {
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
    const [keyword, setKeyword] = useState(searchParams.get("keyword") ?? "");

    const query = useMemo(
        () => ({
            page: searchParams.get("page") ?? 1,
            limit: PAGE_SIZE,
            keyword: searchParams.get("keyword") ?? undefined,
            category: searchParams.get("category") ?? undefined,
            brand: searchParams.get("brand") ?? undefined,
        }),
        [searchParams]
    );

    const load = () => {
        setState((current) => ({ ...current, loading: true }));
        api.products(query)
            .then(({ items, meta }) => setState({ items, meta, loading: false, error: null }))
            .catch((error: unknown) =>
                setState({ items: [], meta: null, loading: false, error: getErrorMessage(error) })
            );
    };

    useEffect(load, [query]);

    useEffect(() => {
        api.categories().then(setCategories).catch(() => setCategories([]));
        api.brands().then(setBrands).catch(() => setBrands([]));
    }, []);

    const patchParams = (patch: Record<string, string | number | undefined>, keepPage = false) => {
        const next = new URLSearchParams(searchParams);
        Object.entries(patch).forEach(([key, value]) => {
            if (!value) next.delete(key);
            else next.set(key, String(value));
        });
        if (!keepPage) next.delete("page");
        setSearchParams(next);
    };

    const remove = async (product: Product) => {
        if (!window.confirm(`Delete “${product.name}”? This cannot be undone.`)) return;

        try {
            await adminApi.deleteProduct(product._id);
            load();
        } catch (error) {
            setState((current) => ({ ...current, error: getErrorMessage(error) }));
        }
    };

    const totalPages = state.meta?.totalPages ?? 1;
    const currentPage = Number(state.meta?.page ?? 1);

    return (
        <div className="max-w-max-width mx-auto">
            {/* Controls */}
            <section className="mb-stack-lg flex flex-col md:flex-row md:items-end justify-between gap-stack-md">
                <div className="flex flex-wrap items-end gap-stack-md">
                    <form
                        className="flex flex-col gap-2 w-full md:w-64"
                        onSubmit={(event) => {
                            event.preventDefault();
                            patchParams({ keyword });
                        }}
                    >
                        <label className="font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                            
                            {t("search_catalog")}
                        </label>
                        <div className="relative">
                            <Icon className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary" name="search" />
                            <input
                                className="w-full ps-10 pe-4 py-2 bg-surface-container-lowest border border-outline-variant focus:outline-none focus:border-primary transition-all font-body-main text-body-main"
                                onChange={(event) => setKeyword(event.target.value)}
                                placeholder={t("search_products")}
                                type="text"
                                value={keyword}
                            />
                        </div>
                    </form>

                    <div className="flex flex-col gap-2">
                        <label className="font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                            
                            {t("category")}
                        </label>
                        <select
                            className="px-4 py-2 bg-surface-container-lowest border border-outline-variant focus:outline-none focus:border-primary transition-all font-body-main text-body-main"
                            onChange={(event) => patchParams({ category: event.target.value })}
                            value={query.category ?? ""}
                        >
                            <option value="">{t("all_categories")}</option>
                            {categories.map((category) => (
                                <option key={category._id} value={category._id}>
                                    {category.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex flex-col gap-2">
                        <label className="font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                            
                            {t("brand")}
                        </label>
                        <select
                            className="px-4 py-2 bg-surface-container-lowest border border-outline-variant focus:outline-none focus:border-primary transition-all font-body-main text-body-main"
                            onChange={(event) => patchParams({ brand: event.target.value })}
                            value={query.brand ?? ""}
                        >
                            <option value="">{t("all_brands")}</option>
                            {brands.map((brand) => (
                                <option key={brand._id} value={brand._id}>
                                    {brand.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <Link
                    className="bg-primary text-on-primary px-6 py-2.5 flex items-center gap-2 hover:opacity-90 transition-all font-button-text text-button-text"
                    to="/admin/products/new"
                >
                    <Icon name="add" />
                    
                    {t("new_product_2")}
                </Link>
            </section>

            {/* Table */}
            <section className="bg-surface-container-lowest border border-outline-variant overflow-hidden">
                {state.loading && <Loading label={t("loading_catalog")} />}
                {state.error && <ErrorState message={state.error} />}

                {!state.loading && !state.error && (
                    <div className="overflow-x-auto">
                        <table className="w-full text-start border-collapse">
                            <thead>
                                <tr className="bg-surface-container-low border-b border-outline-variant">
                                    {["Thumbnail", "Name", "Price", "Stock", "Rating"].map((header) => (
                                        <th
                                            className="px-6 py-4 font-label-micro text-label-micro text-secondary uppercase tracking-widest"
                                            key={header}
                                        >
                                            {header}
                                        </th>
                                    ))}
                                    <th className="px-6 py-4 font-label-micro text-label-micro text-secondary uppercase tracking-widest text-end">
                                        
                                        {t("actions")}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant">
                                {state.items.map((product) => (
                                    <tr className="hover:bg-surface-container transition-colors group" key={product._id}>
                                        <td className="px-6 py-4">
                                            <div className="w-12 h-15 bg-surface-container overflow-hidden border border-outline-variant">
                                                <img
                                                    alt={product.name}
                                                    className="w-full h-full object-cover"
                                                    src={productImage(product)}
                                                />
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-medium text-on-surface">{product.name}</td>
                                        <td className="px-6 py-4 font-body-main">
                                            {formatPrice(product.finalPrice ?? product.price)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span
                                                className={`px-2 py-1 text-xs font-semibold ${
                                                    product.availableItems > 5
                                                        ? "bg-surface-container-high"
                                                        : "bg-error-container text-error"
                                                }`}
                                            >
                                                {product.availableItems > 5
                                                    ? `${product.availableItems} in stock`
                                                    : `${product.availableItems} left`}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center">
                                                <Stars size={18} value={product.averageRating} />
                                                <span className="ms-2 text-xs text-secondary">
                                                    {(product.averageRating ?? 0).toFixed(1)}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-end">
                                            <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <Link
                                                    className="p-2 hover:bg-surface-container-high rounded-full transition-colors"
                                                    title={t("edit")}
                                                    to={`/admin/products/${product._id}`}
                                                >
                                                    <Icon className="text-secondary" name="edit" />
                                                </Link>
                                                <button
                                                    className="p-2 hover:bg-error-container hover:text-error rounded-full transition-colors"
                                                    onClick={() => remove(product)}
                                                    title={t("delete")}
                                                    type="button"
                                                >
                                                    <Icon name="delete" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {state.meta && (
                    <div className="px-6 py-4 border-t border-outline-variant flex items-center justify-between">
                        <span className="text-xs text-secondary font-label-micro uppercase tracking-widest">
                            
                            {t("showing")} {state.items.length}  {t("of")} {state.meta.total}  {t("entries")}
                        </span>
                        <div className="flex items-center gap-1">
                            <button
                                className="w-8 h-8 flex items-center justify-center hover:bg-surface-container transition-colors disabled:opacity-30"
                                disabled={currentPage <= 1}
                                onClick={() => patchParams({ page: currentPage - 1 }, true)}
                                type="button"
                            >
                                <Icon className="!text-sm" name="chevron_left" />
                            </button>
                            <span className="px-3 text-xs font-bold">
                                {currentPage} / {totalPages}
                            </span>
                            <button
                                className="w-8 h-8 flex items-center justify-center hover:bg-surface-container transition-colors disabled:opacity-30"
                                disabled={currentPage >= totalPages}
                                onClick={() => patchParams({ page: currentPage + 1 }, true)}
                                type="button"
                            >
                                <Icon className="!text-sm" name="chevron_right" />
                            </button>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}
