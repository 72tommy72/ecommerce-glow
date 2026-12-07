import Stripe from "stripe";
import { env } from "../../config/env.js";
import type { OrderDocument } from "./order.model.js";

const getStripeClient = (): Stripe => new Stripe(env.stripe.secretKey);

/**
 * Verifies that a webhook call really comes from stripe.
 * `rawBody` must be the untouched Buffer, not a parsed object.
 */
export const constructWebhookEvent = (rawBody: Buffer, signature: string): Stripe.Event => {
    const stripe = getStripeClient();
    return stripe.webhooks.constructEvent(rawBody, signature, env.stripe.webhookSecret);
};

/**
 * Creates a stripe checkout session for an order.
 * Isolated here so the order service stays free of payment provider details.
 */
export const createCheckoutSession = async (
    order: OrderDocument
): Promise<Stripe.Checkout.Session> => {
    const stripe = getStripeClient();

    /**
     * A fixed amount rather than a percentage.
     *
     * `percent_off` is re-derived by Stripe across every line, so once shipping
     * and tax became line items it would have discounted those too — charging
     * less than the order says. The absolute discount was already computed
     * server-side, so it is the figure that gets sent.
     */
    let stripeCoupon: Stripe.Coupon | undefined;
    if (order.discountCents > 0) {
        stripeCoupon = await stripe.coupons.create({
            amount_off: Math.round(order.discountCents * 100),
            currency: "egp",
            duration: "once",
        });
    }

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = order.products.map(
        (product) => ({
            price_data: {
                currency: "EGP",
                product_data: { name: product.name },
                unit_amount: Math.round(product.itemPrice * 100),
            },
            quantity: product.quantity,
        })
    );

    // Both are charged as their own lines so the amount Stripe collects equals
    // the total stored on the order, to the piastre.
    if (order.shippingCents > 0) {
        lineItems.push({
            price_data: {
                currency: "EGP",
                product_data: { name: order.shippingMethod?.name ?? "Delivery" },
                unit_amount: Math.round(order.shippingCents * 100),
            },
            quantity: 1,
        });
    }

    if (order.taxCents > 0) {
        lineItems.push({
            price_data: {
                currency: "EGP",
                product_data: { name: `Tax (${order.taxRate}%)` },
                unit_amount: Math.round(order.taxCents * 100),
            },
            quantity: 1,
        });
    }

    return stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        mode: "payment",
        metadata: { order_id: order._id.toString() },
        success_url: env.stripe.successUrl,
        cancel_url: env.stripe.cancelUrl,
        line_items: lineItems,
        discounts: stripeCoupon ? [{ coupon: stripeCoupon.id }] : [],
    });
};
