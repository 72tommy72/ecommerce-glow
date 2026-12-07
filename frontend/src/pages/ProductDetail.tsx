import type { FormEvent, ReactNode } from "react";
import type { Product, Review, ReviewMeta } from "../types/models";
import { getErrorMessage } from "../lib/errors";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { PLACEHOLDER_IMAGE, formatDate, formatPrice, productImage } from "../lib/format";
import Icon from "../components/Icon";
import ProductCard from "../components/ProductCard";
import Stars from "../components/Stars";
import { ErrorState, Loading } from "../components/Feedback";
import { useT } from "../context/LocaleContext";

const REVIEWS_PER_PAGE = 5;

const initials = (name = ""): string =>
    name
        .split(" ")
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase() || "?";

function Accordion({ title, children }: { title: string; children: ReactNode }) {
    return (
        <details className="group py-4 border-t border-outline-variant first:border-t-0">
            <summary className="flex justify-between items-center cursor-pointer list-none">
                <span className="font-label-micro text-label-micro uppercase tracking-widest text-primary">
                    {title}
                </span>
                <Icon className="group-open:rotate-180 transition-transform" name="expand_more" />
            </summary>
            <div className="pt-4 font-body-main text-secondary text-sm">{children}</div>
        </details>
    );
}

export default function ProductDetail() {
    const t = useT();
    const { productId } = useParams();
    const navigate = useNavigate();
    const { isAuthenticated, user } = useAuth();
    const { addItem } = useCart();

    const [product, setProduct] = useState<Product | null>(null);
    const [activeImage, setActiveImage] = useState<string | null>(null);
    const [quantity, setQuantity] = useState(1);
    const [reviews, setReviews] = useState<{ items: Review[]; meta: ReviewMeta | null; page: number }>({
        items: [],
        meta: null,
        page: 1,
    });
    const [draft, setDraft] = useState<{ rating: number; comment: string }>({ rating: 5, comment: "" });
    const [related, setRelated] = useState<Product[]>([]);
    /** Set while the signed-in customer is editing their own review. */
    const [editingId, setEditingId] = useState<string | null>(null);
    const [status, setStatus] = useState<{
        loading: boolean;
        error: string | null;
        message: string | null;
    }>({ loading: true, error: null, message: null });

    const loadReviews = useCallback(
        async (page = 1, append = false): Promise<void> => {
            const data = await api.reviews(productId, { page, limit: REVIEWS_PER_PAGE }).catch(() => null);
            if (!data) return;
            setReviews((current) => ({
                items: append ? [...current.items, ...data.items] : data.items,
                meta: data.meta ?? null,
                page,
            }));
        },
        [productId]
    );

    useEffect(() => {
        let active = true;
        setStatus({ loading: true, error: null, message: null });

        api.product(productId)
            .then((data) => {
                if (!active) return;
                setProduct(data);
                setActiveImage(productImage(data));
                setQuantity(1);
                setStatus({ loading: false, error: null, message: null });
                loadReviews(1);
            })
            .catch((error: unknown) => {
                if (active) setStatus({ loading: false, error: getErrorMessage(error), message: null });
            });

        return () => {
            active = false;
        };
    }, [productId, loadReviews]);

    const requireAuth = () => {
        if (isAuthenticated) return true;
        navigate("/login", { state: { from: `/product/${productId}` } });
        return false;
    };

    const runAction = async (action: () => Promise<unknown>, successMessage: string) => {
        if (!requireAuth()) return;
        try {
            await action();
            setStatus((current) => ({ ...current, message: successMessage }));
        } catch (error) {
            setStatus((current) => ({ ...current, message: getErrorMessage(error) }));
        }
    };

    useEffect(() => {
        if (!product?.category) return;

        const categoryId =
            typeof product.category === "object" ? product.category._id : product.category;

        let cancelled = false;
        api.products({ category: categoryId, limit: 5 })
            .then((result) => {
                if (cancelled) return;
                const items = (Array.isArray(result) ? result : (result.items ?? [])) as Product[];
                // The product itself is in its own category; drop it and cap at four.
                setRelated(items.filter((entry) => entry._id !== product._id).slice(0, 4));
            })
            .catch(() => null);

        return () => {
            cancelled = true;
        };
    }, [product]);

    const refreshAfterReview = async () => {
        const refreshed = await api.product(productId);
        setProduct(refreshed);
        loadReviews(1);
    };

    const submitReview = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!requireAuth()) return;

        try {
            if (editingId) await api.updateReview(productId, editingId, draft);
            else await api.addReview(productId, draft);

            setDraft({ rating: 5, comment: "" });
            setEditingId(null);
            await refreshAfterReview();
        } catch (error) {
            setStatus((current) => ({ ...current, message: getErrorMessage(error) }));
        }
    };

    const startEditing = (review: Review) => {
        setEditingId(review._id);
        setDraft({ rating: review.rating, comment: review.comment ?? "" });
        document.getElementById("review-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    const removeReview = async (review: Review) => {
        if (!window.confirm("Delete your review?")) return;

        try {
            await api.removeReview(productId, review._id);
            if (editingId === review._id) {
                setEditingId(null);
                setDraft({ rating: 5, comment: "" });
            }
            await refreshAfterReview();
        } catch (error) {
            setStatus((current) => ({ ...current, message: getErrorMessage(error) }));
        }
    };

    if (status.loading) return <Loading label={t("loading_object")} />;
    if (status.error) return <ErrorState message={status.error} />;
    if (!product) return null;

    const gallery = [productImage(product), ...(product.images ?? []).map((image) => image.url)].filter(Boolean);
    const breakdown: Record<number, number> = reviews.meta?.breakdown ?? {};
    const totalReviews = reviews.meta?.total ?? product.totalReviews ?? 0;
    const hasMoreReviews = (reviews.meta?.page ?? 1) < (reviews.meta?.totalPages ?? 1);
    const isNew =
        product.createdAt && Date.now() - new Date(product.createdAt).getTime() < 30 * 24 * 60 * 60 * 1000;

    return (
        <main className="mt-24 md:mt-32 max-w-max-width mx-auto px-margin">
            {/* Product Section */}
            <section className="grid grid-cols-1 md:grid-cols-12 gap-gutter mb-section-v-rhythm">
                {/* Media */}
                <div className="md:col-span-7">
                    <div className="space-y-gutter">
                        <div className="aspect-[4/5] bg-surface-container-lowest border border-outline-variant overflow-hidden group">
                            <img
                                alt={product.name}
                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                                src={activeImage ?? gallery[0] ?? PLACEHOLDER_IMAGE}
                            />
                        </div>

                        {gallery.length > 1 && (
                            <div className="grid grid-cols-3 gap-gutter">
                                {gallery.slice(0, 3).map((url) => (
                                    <button
                                        className={`aspect-[4/5] bg-surface-container-lowest border overflow-hidden transition-colors ${
                                            url === activeImage ? "border-primary" : "border-outline-variant hover:border-primary"
                                        }`}
                                        key={url}
                                        onClick={() => setActiveImage(url)}
                                        type="button"
                                    >
                                        <img alt={product.name} className="w-full h-full object-cover" src={url} />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Details */}
                <div className="md:col-span-5 md:sticky md:top-32 h-fit">
                    <div className="space-y-stack-lg">
                        <div className="space-y-stack-sm">
                            {isNew && (
                                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                    
                                    {t("new_arrival")}
                                </span>
                            )}
                            <h1 className="font-display-lg text-display-lg text-primary">{product.name}</h1>
                            <div className="flex items-center gap-4">
                                <Stars size={14} value={product.averageRating} />
                                <span className="font-body-main text-body-main text-secondary">
                                    ({totalReviews}  {t("reviews_2")}
                                </span>
                            </div>
                        </div>

                        <div className="flex items-baseline gap-4">
                            <span className="font-display-md text-display-md text-primary">
                                {formatPrice(product.finalPrice ?? product.price)}
                            </span>
                            {product.discount ? (
                                <span className="font-body-main text-body-main text-secondary line-through">
                                    {formatPrice(product.price)}
                                </span>
                            ) : null}
                        </div>

                        <p className="font-body-main text-body-main text-secondary leading-relaxed">
                            {product.description}
                        </p>

                        <div className="pt-stack-lg space-y-gutter">
                            <div className="space-y-stack-sm">
                                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                    
                                    {t("quantity")}
                                </span>
                                <div className="flex items-center border border-outline-variant w-fit overflow-hidden">
                                    <button
                                        className="px-4 py-3 hover:bg-surface-container-low transition-colors disabled:opacity-30"
                                        disabled={quantity <= 1}
                                        onClick={() => setQuantity((value) => value - 1)}
                                        type="button"
                                    >
                                        <Icon className="!text-xs" name="remove" />
                                    </button>
                                    <span className="w-12 text-center font-body-main font-medium">{quantity}</span>
                                    <button
                                        className="px-4 py-3 hover:bg-surface-container-low transition-colors disabled:opacity-30"
                                        disabled={quantity >= (product.availableItems ?? 1)}
                                        onClick={() => setQuantity((value) => value + 1)}
                                        type="button"
                                    >
                                        <Icon className="!text-xs" name="add" />
                                    </button>
                                </div>
                                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block">
                                    {product.availableItems}  {t("in_stock_2")}
                                </span>
                            </div>

                            <div className="flex flex-col gap-stack-sm">
                                <button
                                    className="bg-primary text-on-primary py-5 px-8 font-button-text text-button-text hover:opacity-90 transition-opacity uppercase disabled:opacity-40"
                                    disabled={!product.availableItems}
                                    onClick={() => runAction(() => addItem(productId, quantity), "Added to your cart")}
                                    type="button"
                                >
                                    {product.availableItems ? "Add to cart" : "Sold out"}
                                </button>
                                <button
                                    className="border border-outline-variant text-primary py-5 px-8 font-button-text text-button-text hover:bg-surface-container-low transition-colors uppercase flex items-center justify-center gap-2"
                                    onClick={() => runAction(() => api.addToWishlist(productId), "Saved to wishlist")}
                                    type="button"
                                >
                                    <Icon className="!text-base" name="favorite" />
                                    
                                    {t("save_to_wishlist")}
                                </button>
                            </div>

                            {status.message && (
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary text-center">
                                    {status.message}
                                </p>
                            )}
                        </div>

                        <div className="border-t border-outline-variant pt-stack-lg mt-stack-lg">
                            <Accordion title={t("description")}>
                                {product.description || "No description provided for this object yet."}
                            </Accordion>
                            <Accordion title={t("shipping_returns")}>
                                
                                {t("complimentary_carbon_neutral_shipping_on_every_o")}
                            </Accordion>
                            <Accordion title={t("care_guide")}>
                                
                                {t("wipe_with_a_soft_damp_cloth_avoid_harsh_chemical")}
                            </Accordion>
                        </div>
                    </div>
                </div>
            </section>

            {related.length > 0 && (
                <section className="border-t border-outline-variant py-section-v-rhythm">
                    <h2 className="font-display-md text-display-md text-primary mb-stack-lg">
                        
                        {t("frequently_bought_together")}
                    </h2>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                        {related.map((entry) => (
                            <ProductCard key={entry._id} product={entry} />
                        ))}
                    </div>
                </section>
            )}

            {/* Customer Reviews */}
            <section className="border-t border-outline-variant py-section-v-rhythm">
                <h2 className="font-display-md text-display-md text-primary mb-12">{t("customer_reviews")}</h2>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter items-start">
                    {/* Summary + form */}
                    <div className="md:col-span-4 space-y-12">
                        <div className="p-8 bg-surface-container-lowest border border-outline-variant">
                            <div className="text-center mb-8">
                                <div className="text-6xl font-display-md text-primary">
                                    {(product.averageRating ?? 0).toFixed(1)}
                                </div>
                                <div className="flex justify-center my-2">
                                    <Stars size={24} value={product.averageRating} />
                                </div>
                                <p className="font-label-micro text-label-micro uppercase text-secondary">
                                    
                                    {t("based_on")} {totalReviews}  {t("reviews_3")}
                                </p>
                            </div>

                            <div className="space-y-3">
                                {[5, 4, 3, 2, 1].map((star) => {
                                    const count = breakdown[star] ?? 0;
                                    const percent = totalReviews ? Math.round((count / totalReviews) * 100) : 0;

                                    return (
                                        <div className="flex items-center gap-3" key={star}>
                                            <span className="font-label-micro w-4 text-secondary">{star}</span>
                                            <div className="flex-1 h-1 bg-surface-container-high rounded-full">
                                                <div
                                                    className="h-1 bg-primary rounded-full transition-all"
                                                    style={{ width: `${percent}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-6">
                            <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-primary">
                                {editingId ? "Edit your review" : "Write a review"}
                            </h3>
                            <form className="space-y-4" id="review-form" onSubmit={submitReview}>
                                <div>
                                    <label className="font-label-micro text-label-micro text-secondary mb-2 block uppercase">
                                        
                                        {t("rating")}
                                    </label>
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4, 5].map((value) => (
                                            <button
                                                aria-label={`${value} stars`}
                                                className="material-symbols-outlined transition-colors"
                                                key={value}
                                                onClick={() => setDraft((current) => ({ ...current, rating: value }))}
                                                style={
                                                    value <= draft.rating
                                                        ? { color: "var(--c-primary)", fontVariationSettings: "'FILL' 1" }
                                                        : { color: "var(--c-outline)" }
                                                }
                                                type="button"
                                            >
                                                
                                                {t("star")}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <textarea
                                    className="w-full bg-surface-container-lowest border border-outline-variant p-4 font-body-main focus:outline-none focus:border-primary transition-all"
                                    maxLength={500}
                                    onChange={(event) => setDraft((current) => ({ ...current, comment: event.target.value }))}
                                    placeholder={t("share_your_experience")}
                                    rows={4}
                                    value={draft.comment}
                                />

                                <button
                                    className="bg-primary text-on-primary py-4 px-8 font-button-text text-button-text uppercase w-full"
                                    type="submit"
                                >
                                    {editingId ? "Update Review" : "Submit Review"}
                                </button>

                                {editingId && (
                                    <button
                                        className="w-full font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors"
                                        onClick={() => {
                                            setEditingId(null);
                                            setDraft({ rating: 5, comment: "" });
                                        }}
                                        type="button"
                                    >
                                        
                                        {t("cancel")}
                                    </button>
                                )}
                            </form>
                        </div>
                    </div>

                    {/* Review cards */}
                    <div className="md:col-span-8 space-y-gutter">
                        {reviews.items.length === 0 && (
                            <p className="text-secondary">{t("no_reviews_yet_be_the_first_to_write_one")}</p>
                        )}

                        {reviews.items.map((review) => (
                            <article
                                className="p-8 bg-surface-container-lowest border border-outline-variant space-y-4"
                                key={review._id}
                            >
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-full bg-surface-container-high flex items-center justify-center font-display-md text-primary text-sm overflow-hidden">
                                            {review.userId?.profileImage?.url ? (
                                                <img
                                                    alt={review.userId?.userName}
                                                    className="w-full h-full object-cover"
                                                    src={review.userId.profileImage.url}
                                                />
                                            ) : (
                                                initials(review.userId?.userName)
                                            )}
                                        </div>
                                        <div>
                                            <div className="font-body-main font-semibold text-primary">
                                                {review.userId?.userName ?? "Anonymous"}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-label-micro text-label-micro text-secondary uppercase">
                                                    {formatDate(review.createdAt)}
                                                </span>
                                                {review.isVerifiedPurchase && (
                                                    <>
                                                        <span className="w-1 h-1 bg-outline-variant rounded-full" />
                                                        <span className="font-label-micro text-[9px] bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded-full uppercase tracking-tighter">
                                                            
                                                            {t("verified_purchase")}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <Stars size={14} value={review.rating} />
                                </div>

                                {review.comment && (
                                    <p className="font-body-main text-secondary leading-relaxed">{review.comment}</p>
                                )}

                                {user && review.userId?._id === user._id && (
                                    <div className="flex justify-end gap-6 border-t border-outline-variant pt-4">
                                        <button
                                            className="font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors"
                                            onClick={() => startEditing(review)}
                                            type="button"
                                        >
                                            
                                            {t("edit")}
                                        </button>
                                        <button
                                            className="font-label-micro text-label-micro uppercase tracking-widest text-error hover:opacity-70 transition-opacity"
                                            onClick={() => removeReview(review)}
                                            type="button"
                                        >
                                            
                                            {t("delete")}
                                        </button>
                                    </div>
                                )}
                            </article>
                        ))}

                        {hasMoreReviews && (
                            <button
                                className="w-full py-4 border-b border-outline-variant font-label-micro text-label-micro uppercase tracking-widest text-primary hover:bg-surface-container-lowest transition-colors"
                                onClick={() => loadReviews(reviews.page + 1, true)}
                                type="button"
                            >
                                
                                {t("load_more_reviews")}
                            </button>
                        )}
                    </div>
                </div>
            </section>
        </main>
    );
}
