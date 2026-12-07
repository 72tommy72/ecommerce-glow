import type { Review } from "../../types/models";
import type { ListState } from "../../types/ui";
import { getErrorMessage } from "../../lib/errors";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { adminApi } from "../../lib/api";
import { formatDate, objectOf, productImage } from "../../lib/format";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import Stars from "../../components/Stars";
import { useT } from "../../context/LocaleContext";

const FILTERS = [
    { label: "all_reviews", value: "" },
    { label: "n_5_stars", value: "5" },
    { label: "n_4_stars", value: "4" },
    { label: "n_3_stars", value: "3" },
    { label: "n_2_stars", value: "2" },
    { label: "n_1_star", value: "1" },
];

const PAGE_SIZE = 10;

export default function AdminReviews() {
    const t = useT();
    const [searchParams, setSearchParams] = useSearchParams();
    const [state, setState] = useState<ListState<Review>>({
        items: [],
        meta: null,
        loading: true,
        error: null,
    });
    const [busy, setBusy] = useState<string | null>(null);

    const query = useMemo(
        () => ({
            page: searchParams.get("page") ?? 1,
            limit: PAGE_SIZE,
            rating: searchParams.get("rating") ?? undefined,
        }),
        [searchParams]
    );

    const load = () => {
        setState((current) => ({ ...current, loading: true }));
        adminApi
            .reviews(query)
            .then(({ items, meta }) => setState({ items, meta, loading: false, error: null }))
            .catch((error: unknown) =>
                setState({ items: [], meta: null, loading: false, error: getErrorMessage(error) })
            );
    };

    useEffect(load, [query]);

    const patchParams = (patch: Record<string, string | number | undefined>) => {
        const next = new URLSearchParams(searchParams);
        Object.entries(patch).forEach(([key, value]) => {
            if (!value) next.delete(key);
            else next.set(key, String(value));
        });
        if (!("page" in patch)) next.delete("page");
        setSearchParams(next);
    };

    const remove = async (review: Review) => {
        if (!window.confirm("Delete this review? The product rating will be recalculated.")) return;

        setBusy(review._id);
        try {
            await adminApi.deleteReview(review._id);
            load();
        } catch (error) {
            setState((current) => ({ ...current, error: getErrorMessage(error) }));
        } finally {
            setBusy(null);
        }
    };

    const activeRating = searchParams.get("rating") ?? "";
    const currentPage = Number(state.meta?.page ?? 1);
    const totalPages = state.meta?.totalPages ?? 1;

    return (
        <div className="max-w-[1000px] mx-auto">
            <div className="mb-10 flex flex-col gap-6">
                <div className="flex justify-between items-end">
                    <div>
                        <h3 className="font-display-md text-2xl font-bold mb-2">{t("customer_feedback")}</h3>
                        <p className="text-secondary font-body-main">
                            
                            {t("manage_and_moderate_product_reviews_across_the_c")}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
                    {FILTERS.map((filter) => (
                        <button
                            className={`px-5 py-2 rounded-full font-button-text text-xs whitespace-nowrap transition-colors ${
                                activeRating === filter.value
                                    ? "bg-primary text-on-primary"
                                    : "border border-outline-variant bg-surface-container-lowest text-secondary hover:border-primary"
                            }`}
                            key={t(filter.label)}
                            onClick={() => patchParams({ rating: filter.value })}
                            type="button"
                        >
                            {t(filter.label)}
                        </button>
                    ))}
                </div>
            </div>

            {state.loading && <Loading label={t("loading_reviews")} />}
            {state.error && <ErrorState message={state.error} />}

            {!state.loading && !state.error && state.items.length === 0 && (
                <p className="text-secondary font-label-micro uppercase tracking-widest">{t("no_reviews_found")}</p>
            )}

            <div className="space-y-gutter">
                {state.items.map((review) => (
                    <article
                        className="bg-surface-container-lowest border border-outline-variant p-6 flex gap-6 hover:border-secondary transition-all"
                        key={review._id}
                    >
                        <Link
                            className="w-24 h-24 flex-shrink-0 border border-outline-variant bg-surface overflow-hidden"
                            to={`/product/${objectOf(review.productId)?._id ?? ""}`}
                        >
                            <img
                                alt={objectOf(review.productId)?.name}
                                className="w-full h-full object-cover"
                                src={productImage(objectOf(review.productId))}
                            />
                        </Link>

                        <div className="flex-1">
                            <div className="flex justify-between items-start mb-2 gap-4">
                                <div>
                                    <h4 className="font-button-text text-primary text-base">
                                        {objectOf(review.productId)?.name ?? "Deleted product"}
                                    </h4>
                                    <div className="flex flex-wrap items-center gap-2 mt-1">
                                        <span className="font-label-micro text-secondary">{t("reviewer")}</span>
                                        <span className="font-button-text text-sm">
                                            {review.userId?.userName ?? "Anonymous"}
                                        </span>
                                        {review.isVerifiedPurchase && (
                                            <span className="bg-surface-container text-secondary font-label-micro px-2 py-0.5 uppercase tracking-tighter">
                                                
                                                {t("verified_purchase")}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="text-end shrink-0">
                                    <Stars className="mb-1" size={14} value={review.rating} />
                                    <span className="font-label-micro text-secondary block">
                                        {formatDate(review.createdAt)}
                                    </span>
                                </div>
                            </div>

                            {review.comment && (
                                <p className="font-body-main text-on-surface-variant mb-6 italic">
                                    “{review.comment}”
                                </p>
                            )}

                            <div className="flex justify-end border-t border-outline-variant pt-4">
                                <button
                                    className="font-button-text text-xs uppercase tracking-widest text-error hover:underline transition-all flex items-center gap-1 disabled:opacity-40"
                                    disabled={busy === review._id}
                                    onClick={() => remove(review)}
                                    type="button"
                                >
                                    <Icon className="!text-base" name="delete" />
                                    
                                    {t("delete_review")}
                                </button>
                            </div>
                        </div>
                    </article>
                ))}
            </div>

            {totalPages > 1 && (
                <div className="mt-stack-lg flex justify-center items-center gap-4">
                    <button
                        className="text-secondary hover:text-primary transition-colors disabled:opacity-30"
                        disabled={currentPage <= 1}
                        onClick={() => patchParams({ page: currentPage - 1, rating: activeRating })}
                        type="button"
                    >
                        <Icon name="chevron_left" />
                    </button>
                    <span className="font-label-micro text-label-micro uppercase tracking-widest">
                        {currentPage} / {totalPages}
                    </span>
                    <button
                        className="text-secondary hover:text-primary transition-colors disabled:opacity-30"
                        disabled={currentPage >= totalPages}
                        onClick={() => patchParams({ page: currentPage + 1, rating: activeRating })}
                        type="button"
                    >
                        <Icon name="chevron_right" />
                    </button>
                </div>
            )}
        </div>
    );
}
