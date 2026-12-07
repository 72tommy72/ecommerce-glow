import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { formatPrice, productImage } from "../lib/format";
import { Loading } from "../components/Feedback";
import Icon from "../components/Icon";
import { useT } from "../context/LocaleContext";

export default function Cart() {
    const t = useT();
    const { cart, loading, addItem, removeItem } = useCart();
    const navigate = useNavigate();
    const [busy, setBusy] = useState<string | null>(null);
    const [coupon, setCoupon] = useState(localStorage.getItem("coupon") ?? "");
    const [couponApplied, setCouponApplied] = useState(false);

    const items = cart?.products ?? [];

    const withBusy = async (productId: string, action: () => Promise<unknown>) => {
        setBusy(productId);
        try {
            await action();
        } finally {
            setBusy(null);
        }
    };

    /** The coupon is validated by the API when the order is placed. */
    const applyCoupon = () => {
        const code = coupon.trim().toUpperCase();
        if (code) localStorage.setItem("coupon", code);
        else localStorage.removeItem("coupon");
        setCoupon(code);
        setCouponApplied(true);
    };

    if (loading) return <Loading label={t("loading_your_cart")} />;

    if (items.length === 0) {
        return (
            <main className="pt-32 pb-section-v-rhythm max-w-max-width mx-auto px-margin">
                <div className="py-section-v-rhythm text-center max-w-xl mx-auto space-y-stack-lg">
                    <div className="mb-stack-lg">
                        <Icon className="!text-6xl text-outline-variant" name="shopping_bag" />
                    </div>
                    <h2 className="font-display-lg text-display-lg">{t("your_cart_is_empty")}</h2>
                    <p className="text-secondary text-body-main">
                        
                        {t("browse_our_curated_collection_of_architectural_o")}
                    </p>
                    <div className="pt-stack-lg">
                        <Link
                            className="inline-block bg-primary text-on-primary px-10 py-5 font-button-text text-button-text uppercase tracking-[0.2em] hover:opacity-90 transition-opacity"
                            to="/products"
                        >
                            
                            {t("continue_shopping")}
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="pt-32 pb-section-v-rhythm max-w-max-width mx-auto px-margin">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter items-start">
                {/* Cart table */}
                <div className="md:col-span-8 space-y-stack-lg">
                    <h1 className="font-display-lg text-display-lg mb-stack-lg">{t("your_cart")}</h1>

                    <div className="editorial-border bg-surface-container-lowest overflow-hidden">
                        <table className="w-full text-start border-collapse">
                            <thead className="bg-surface-container border-b border-outline-variant">
                                <tr>
                                    <th className="py-4 px-6 font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                        
                                        {t("product")}
                                    </th>
                                    <th className="py-4 px-6 font-label-micro text-label-micro uppercase tracking-widest text-secondary text-center">
                                        
                                        {t("quantity")}
                                    </th>
                                    <th className="py-4 px-6 font-label-micro text-label-micro uppercase tracking-widest text-secondary text-end">
                                        
                                        {t("price")}
                                    </th>
                                    <th className="py-4 px-6 w-10" />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant">
                                {items.map((item) => {
                                    const product = item.productId ?? {};
                                    const unitPrice = product.finalPrice ?? product.price ?? 0;
                                    const maxQuantity = Math.max(product.availableItems ?? 99, 1);

                                    return (
                                        <tr className="cart-table-row group" key={product._id ?? item._id}>
                                            <td className="py-6 px-6">
                                                <div className="flex items-center gap-stack-md">
                                                    <Link
                                                        className="w-20 h-24 bg-surface-container editorial-border flex-shrink-0 overflow-hidden block"
                                                        to={`/product/${product._id}`}
                                                    >
                                                        <img
                                                            alt={product.name}
                                                            className="w-full h-full object-cover"
                                                            src={productImage(product)}
                                                        />
                                                    </Link>
                                                    <div>
                                                        <Link
                                                            className="font-body-main font-medium hover:opacity-70"
                                                            to={`/product/${product._id}`}
                                                        >
                                                            {product.name}
                                                        </Link>
                                                        <p className="font-label-micro text-secondary mt-1">
                                                            {formatPrice(unitPrice)}  {t("each")}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-6 px-6">
                                                <div className="flex items-center justify-center">
                                                    <div className="flex items-center border border-outline-variant">
                                                        <button
                                                            className="px-3 py-2 hover:bg-surface-container transition-colors text-lg disabled:opacity-30"
                                                            disabled={busy === product._id || item.quantity <= 1}
                                                            onClick={() =>
                                                                withBusy(product._id, () =>
                                                                    addItem(product._id, item.quantity - 1)
                                                                )
                                                            }
                                                            type="button"
                                                        >
                                                            -
                                                        </button>
                                                        <span className="px-4 py-2 font-body-main min-w-[40px] text-center border-x border-outline-variant">
                                                            {item.quantity}
                                                        </span>
                                                        <button
                                                            className="px-3 py-2 hover:bg-surface-container transition-colors text-lg disabled:opacity-30"
                                                            disabled={busy === product._id || item.quantity >= maxQuantity}
                                                            onClick={() =>
                                                                withBusy(product._id, () =>
                                                                    addItem(product._id, item.quantity + 1)
                                                                )
                                                            }
                                                            type="button"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-6 px-6 text-end font-body-main font-medium">
                                                {formatPrice(unitPrice * item.quantity)}
                                            </td>

                                            <td className="py-6 px-6">
                                                <button
                                                    aria-label={t("remove")}
                                                    className="text-secondary hover:text-error transition-colors"
                                                    disabled={busy === product._id}
                                                    onClick={() => withBusy(product._id, () => removeItem(product._id))}
                                                    type="button"
                                                >
                                                    <Icon name="close" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex justify-between items-center pt-stack-md">
                        <Link
                            className="text-secondary hover:text-primary transition-colors flex items-center gap-2 group"
                            to="/products"
                        >
                            <Icon className="ltr:group-hover:-translate-x-1 rtl:group-hover:translate-x-1 transition-transform" name="arrow_back" />
                            
                            {t("continue_shopping")}
                        </Link>
                    </div>
                </div>

                {/* Summary */}
                <aside className="md:col-span-4 md:sticky md:top-32">
                    <div className="bg-surface-container-lowest editorial-border p-8 space-y-6">
                        <h2 className="font-display-md text-2xl tracking-tight">{t("order_summary")}</h2>

                        <div className="space-y-4 border-b border-outline-variant pb-6">
                            <div className="flex justify-between text-body-main">
                                <span className="text-secondary">{t("subtotal")}</span>
                                <span>{formatPrice(cart.subTotal)}</span>
                            </div>
                            <div className="flex justify-between text-body-main">
                                <span className="text-secondary">{t("shipping")}</span>
                                <span className="text-label-micro uppercase tracking-widest">{t("calculated_at_checkout")}</span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block">
                                
                                {t("coupon_code")}
                            </label>
                            <div className="flex gap-2">
                                <input
                                    className="flex-1 bg-surface-container-low border border-outline-variant px-4 py-3 text-body-main focus:outline-none focus:border-primary uppercase"
                                    maxLength={5}
                                    onChange={(event) => {
                                        setCoupon(event.target.value);
                                        setCouponApplied(false);
                                    }}
                                    placeholder={t("enter_code")}
                                    type="text"
                                    value={coupon}
                                />
                                <button
                                    className="bg-surface-container-high px-6 py-3 font-button-text text-button-text uppercase tracking-widest hover:bg-secondary-container transition-colors"
                                    onClick={applyCoupon}
                                    type="button"
                                >
                                    
                                    {t("apply")}
                                </button>
                            </div>
                            {couponApplied && (
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                    {coupon ? "Code saved — the discount is applied at checkout." : "Code removed."}
                                </p>
                            )}
                        </div>

                        <div className="flex justify-between items-baseline pt-4">
                            <span className="font-display-md text-xl">{t("total")}</span>
                            <span className="font-display-md text-2xl">{formatPrice(cart.subTotal)}</span>
                        </div>

                        <button
                            className="w-full bg-primary text-on-primary py-5 font-button-text text-button-text uppercase tracking-[0.2em] hover:opacity-90 transition-opacity flex items-center justify-center gap-3"
                            onClick={() => navigate("/checkout")}
                            type="button"
                        >
                            
                            {t("checkout")}
                            <Icon name="lock" />
                        </button>

                        <div className="flex items-center justify-center gap-4 pt-4 opacity-40">
                            <Icon name="payments" />
                            <Icon name="credit_card" />
                            <Icon name="account_balance_wallet" />
                        </div>
                    </div>
                </aside>
            </div>
        </main>
    );
}
