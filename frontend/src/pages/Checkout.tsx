import type { ChangeEvent } from "react";
import type { ShippingOption } from "../types/models";
import { getErrorMessage } from "../lib/errors";
interface CheckoutForm {
    address: string;
    phone: string;
    country: string;
    payment: string;
    coupon: string;
}

/** Enough to be useful without pretending to be a full ISO list. */
const COUNTRIES = [
    { code: "EG", name: "egypt" },
    { code: "SA", name: "saudi_arabia" },
    { code: "AE", name: "united_arab_emirates" },
    { code: "GB", name: "united_kingdom" },
    { code: "US", name: "united_states" },
];
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useCart } from "../context/CartContext";
import { formatPrice, productImage } from "../lib/format";
import { Loading } from "../components/Feedback";
import Icon from "../components/Icon";
import { useT } from "../context/LocaleContext";

export default function Checkout() {
    const t = useT();
    const { cart, loading, refresh } = useCart();
    const navigate = useNavigate();

    const [form, setForm] = useState<CheckoutForm>({
        address: "",
        phone: "",
        country: "EG",
        payment: "visa",
        coupon: "",
    });
    const [options, setOptions] = useState<ShippingOption[]>([]);
    const [methodId, setMethodId] = useState("");
    const [quoting, setQuoting] = useState(false);
    const [wallet, setWallet] = useState({ balance: 0, apply: false });
    const [points, setPoints] = useState({ balance: 0, apply: false });
    const [summaryOpen, setSummaryOpen] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const stored = localStorage.getItem("coupon");
        if (stored) setForm((current) => ({ ...current, coupon: stored }));

        // Both are optional extras; failing to read them must not block checkout.
        void api
            .wallet({ limit: 1 })
            .then((result) => setWallet({ balance: result.balance, apply: false }))
            .catch(() => null);
        void api
            .loyalty({ limit: 1 })
            .then((result) => setPoints({ balance: result.balance, apply: false }))
            .catch(() => null);
    }, []);

    const items = cart?.products ?? [];
    const itemCount = items.reduce((total, item) => total + item.quantity, 0);
    const subtotal = cart?.subTotal ?? 0;

    /**
     * Re-quoted whenever the destination or the subtotal changes, because a
     * free-shipping threshold depends on both.
     */
    useEffect(() => {
        if (!form.country || subtotal <= 0) {
            setOptions([]);
            return;
        }

        let cancelled = false;
        setQuoting(true);

        api.shippingQuote({ country: form.country, subtotalCents: Math.round(subtotal) })
            .then((result) => {
                if (cancelled) return;
                setOptions(result);
                setMethodId((current) =>
                    result.some((option) => option.methodId === current)
                        ? current
                        : (result[0]?.methodId ?? "")
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setQuoting(false);
            });

        return () => {
            cancelled = true;
        };
    }, [form.country, subtotal]);

    const selectedOption = options.find((option) => option.methodId === methodId);
    const delivery = selectedOption?.priceCents ?? 0;

    const update =
        (field: keyof CheckoutForm) =>
        (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((current) => ({ ...current, [field]: event.target.value }));

    const submit = async (event) => {
        event.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            const response = await api.createOrder({
                address: form.address,
                phone: form.phone,
                payment: form.payment,
                country: form.country,
                ...(methodId ? { shippingMethodId: methodId } : {}),
                ...(form.coupon ? { coupon: form.coupon.trim().toUpperCase() } : {}),
            });

            localStorage.removeItem("coupon");

            const checkoutUrl = (response as { results?: string }).results;
            if (checkoutUrl) {
                window.location.href = checkoutUrl; // stripe hosted page
                return;
            }

            await refresh();
            navigate("/order-confirmed", { state: { message: String(response.message ?? "") } });
        } catch (submitError) {
            setError(getErrorMessage(submitError));
            setSubmitting(false);
        }
    };

    if (loading) return <Loading label={t("loading_your_cart")} />;

    if (items.length === 0) {
        return (
            <main className="min-h-screen pt-[120px] pb-section-v-rhythm px-margin text-center">
                <h1 className="font-display-md text-display-md text-primary mb-stack-md">{t("your_cart_is_empty")}</h1>
                <Link
                    className="inline-block bg-primary text-on-primary px-10 py-4 font-button-text text-button-text uppercase"
                    to="/products"
                >
                    
                    {t("continue_shopping_2")}
                </Link>
            </main>
        );
    }

    return (
        <main className="min-h-screen pt-[120px] pb-section-v-rhythm px-margin">
            <form
                className="max-w-[640px] mx-auto bg-surface border border-outline-variant overflow-hidden"
                onSubmit={submit}
            >
                <div className="p-stack-lg border-b border-outline-variant">
                    <h1 className="font-display-md text-display-md text-primary">{t("checkout")}</h1>
                    <p className="font-body-main text-secondary mt-stack-sm">
                        
                        {t("complete_your_editorial_collection_purchase")}
                    </p>
                </div>

                {/* Shipping */}
                <section className="p-stack-lg border-b border-outline-variant">
                    <label className="block font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-stack-sm">
                        
                        {t("shipping_address")}
                    </label>
                    <textarea
                        className="field-box resize-none placeholder:text-outline"
                        minLength={10}
                        onChange={update("address")}
                        placeholder={t("street_address_apartment_city_postal_code")}
                        required
                        rows={3}
                        value={form.address}
                    />

                    <div className="mt-stack-lg">
                        <label
                            className="block font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-stack-sm"
                            htmlFor="country"
                        >
                            
                            {t("country")}
                        </label>
                        <select
                            className="field-box cursor-pointer"
                            id="country"
                            onChange={update("country")}
                            value={form.country}
                        >
                            {COUNTRIES.map((country) => (
                                <option key={country.code} value={country.code}>
                                    {t(country.name)}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="mt-stack-lg">
                        <label className="block font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-stack-sm">
                            
                            {t("phone_number")}
                        </label>
                        <input
                            className="field-box placeholder:text-outline"
                            onChange={update("phone")}
                            placeholder="01012345678"
                            required
                            type="tel"
                            value={form.phone}
                        />
                    </div>
                </section>

                {/* Delivery */}
                <section className="p-stack-lg border-b border-outline-variant">
                    <label className="block font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-stack-md">
                        
                        {t("delivery_options")}
                    </label>

                    {quoting ? (
                        <p className="font-body-main text-body-main text-secondary">
                            
                            {t("checking_delivery_options")}
                        </p>
                    ) : options.length === 0 ? (
                        <p className="font-body-main text-body-main text-secondary">
                            {/* An empty list means "we do not ship there", never "free". */}
                            
                            {t("no_delivery_options_are_available_for_that_count")}
                        </p>
                    ) : (
                        <div className="flex flex-col gap-stack-sm">
                            {options.map((option) => {
                                const selected = option.methodId === methodId;
                                return (
                                    <button
                                        className={`flex items-center justify-between gap-stack-md p-stack-md border text-start transition-colors ${
                                            selected
                                                ? "border-primary bg-surface-container-lowest"
                                                : "border-outline-variant hover:bg-surface-container-low"
                                        }`}
                                        key={option.methodId}
                                        onClick={() => setMethodId(option.methodId)}
                                        type="button"
                                    >
                                        <span>
                                            <span className="block font-button-text text-button-text text-primary uppercase">
                                                {option.name}
                                            </span>
                                            <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                                {option.minDeliveryDays}{t("sym")}{option.maxDeliveryDays}  {t("days")}
                                            </span>
                                        </span>
                                        <span className="font-body-main text-body-main text-primary whitespace-nowrap">
                                            {option.isFree || option.priceCents === 0
                                                ? "Free"
                                                : formatPrice(option.priceCents)}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Payment */}
                <section className="p-stack-lg border-b border-outline-variant">
                    <label className="block font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-stack-md">
                        
                        {t("payment_method")}
                    </label>
                    <div className="grid grid-cols-2 gap-stack-md">
                        {[
                            { value: "visa", icon: "credit_card", label: t("card") },
                            { value: "cash", icon: "payments", label: t("cash") },
                        ].map((method) => {
                            const selected = form.payment === method.value;

                            return (
                                <button
                                    className={`group flex flex-col items-center justify-center p-stack-lg transition-all ${
                                        selected ? "border-2 border-primary" : "border border-outline-variant hover:border-primary/50"
                                    }`}
                                    key={method.value}
                                    onClick={() => setForm((current) => ({ ...current, payment: method.value }))}
                                    type="button"
                                >
                                    <Icon
                                        className={`!text-[32px] mb-stack-sm ${selected ? "text-primary" : "text-secondary group-hover:text-primary"}`}
                                        name={method.icon}
                                    />
                                    <span
                                        className={`font-body-main text-body-main ${selected ? "text-primary" : "text-secondary group-hover:text-primary"}`}
                                    >
                                        {method.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    {form.payment === "visa" && (
                        <p className="mt-stack-md font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                            
                            {t("card_details_are_entered_on_stripe_s_secure_page")}
                        </p>
                    )}
                </section>

                {/* Coupon */}
                <section className="p-stack-lg border-b border-outline-variant">
                    <label className="block font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-stack-sm">
                        
                        {t("coupon_code")}
                    </label>
                    <input
                        className="field-box placeholder:text-outline uppercase"
                        maxLength={5}
                        onChange={update("coupon")}
                        placeholder={t("optional")}
                        type="text"
                        value={form.coupon}
                    />

                    {wallet.balance > 0 && (
                        <label className="mt-stack-md flex items-center justify-between gap-stack-md p-stack-md border border-outline-variant cursor-pointer">
                            <span>
                                <span className="block font-button-text text-button-text uppercase text-primary">
                                    
                                    {t("use_store_credit")}
                                </span>
                                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                    {formatPrice(wallet.balance)}  {t("available")}
                                </span>
                            </span>
                            <input
                                checked={wallet.apply}
                                className="w-5 h-5 accent-[var(--c-primary)]"
                                onChange={(event) =>
                                    setWallet((current) => ({ ...current, apply: event.target.checked }))
                                }
                                type="checkbox"
                            />
                        </label>
                    )}

                    {points.balance > 0 && (
                        <label className="mt-stack-sm flex items-center justify-between gap-stack-md p-stack-md border border-outline-variant cursor-pointer">
                            <span>
                                <span className="block font-button-text text-button-text uppercase text-primary">
                                    
                                    {t("redeem_points")}
                                </span>
                                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                    {points.balance.toLocaleString()}  {t("available")}
                                </span>
                            </span>
                            <input
                                checked={points.apply}
                                className="w-5 h-5 accent-[var(--c-primary)]"
                                onChange={(event) =>
                                    setPoints((current) => ({ ...current, apply: event.target.checked }))
                                }
                                type="checkbox"
                            />
                        </label>
                    )}
                </section>

                {/* Order Summary */}
                <section className="border-b border-outline-variant">
                    <button
                        className="w-full flex items-center justify-between p-stack-lg focus:outline-none"
                        onClick={() => setSummaryOpen((open) => !open)}
                        type="button"
                    >
                        <div className="flex items-center gap-stack-sm">
                            <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                
                                {t("order_summary")}
                            </span>
                            <span className="font-body-main text-primary font-semibold ms-2">({itemCount}  {t("items_3")}</span>
                        </div>
                        <Icon
                            className={`transition-transform text-secondary ${summaryOpen ? "rotate-180" : ""}`}
                            name="expand_more"
                        />
                    </button>

                    {summaryOpen && (
                        <div className="px-stack-lg">
                            <div className="pb-stack-lg space-y-stack-md">
                                {items.map((item) => {
                                    const product = item.productId ?? {};
                                    const unitPrice = product.finalPrice ?? product.price ?? 0;

                                    return (
                                        <div className="flex items-center justify-between" key={product._id ?? item._id}>
                                            <div className="flex items-center gap-stack-md">
                                                <div className="w-12 h-12 bg-surface-container border border-outline-variant overflow-hidden">
                                                    <img
                                                        alt={product.name}
                                                        className="w-full h-full object-cover"
                                                        src={productImage(product)}
                                                    />
                                                </div>
                                                <div>
                                                    <p className="font-body-main text-body-main text-primary">{product.name}</p>
                                                    <p className="font-label-micro text-label-micro text-secondary">
                                                        
                                                        {t("qty")} {item.quantity}
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="font-body-main text-body-main text-primary">
                                                {formatPrice(unitPrice * item.quantity)}
                                            </p>
                                        </div>
                                    );
                                })}

                                <div className="pt-stack-md border-t border-outline-variant space-y-stack-sm">
                                    <div className="flex justify-between text-secondary">
                                        <span className="font-body-main text-body-main">{t("subtotal")}</span>
                                        <span className="font-body-main text-body-main">{formatPrice(cart.subTotal)}</span>
                                    </div>
                                    <div className="flex justify-between text-secondary">
                                        <span className="font-body-main text-body-main">{t("delivery")}</span>
                                        <span className="font-body-main text-body-main">
                                            {selectedOption
                                                ? selectedOption.isFree || delivery === 0
                                                    ? "Free"
                                                    : formatPrice(delivery)
                                                : "\u2014"}
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-secondary">
                                        <span className="font-body-main text-body-main">{t("tax")}</span>
                                        <span className="font-body-main text-body-main">
                                            
                                            {t("applied_at_checkout")}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </section>

                {/* Total + CTA */}
                <div className="p-stack-lg bg-surface">
                    <div className="flex justify-between items-center mb-stack-lg">
                        <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                            
                            {t("estimated_total")}
                        </span>
                        <span className="font-display-md text-display-md text-primary">
                            {formatPrice(cart.subTotal + delivery)}
                        </span>
                    </div>

                    <p className="mb-stack-md font-label-micro text-label-micro text-secondary">
                        {/* The server recomputes everything; this figure is guidance. */}
                        
                        {t("discounts_and_tax_are_applied_by_the_server_when")}
                    </p>

                    {error && (
                        <p className="mb-stack-md font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                            {error}
                        </p>
                    )}

                    <button
                        className="w-full py-stack-lg bg-primary text-on-primary font-button-text text-button-text hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-stack-sm disabled:opacity-50"
                        disabled={submitting}
                        type="submit"
                    >
                        <span>{submitting ? "Placing order…" : "Place Order"}</span>
                        <Icon className="!text-[18px] ms-2" name="arrow_forward" />
                    </button>

                    <p className="text-center font-label-micro text-label-micro text-secondary mt-stack-md">
                        
                        {t("by_placing_your_order_you_agree_to_our_terms_of")}
                    </p>
                </div>
            </form>
        </main>
    );
}
