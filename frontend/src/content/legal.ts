/**
 * Copy for the static policy pages.
 *
 * These are structural drafts, not legal advice — the wording needs a review
 * before the shop takes real money. Everything in square brackets has to be
 * replaced with your own details.
 */
export interface LegalSection {
    heading: string;
    body: string[];
}

export interface LegalPage {
    slug: string;
    title: string;
    intro: string;
    updated: string;
    sections: LegalSection[];
}

const COMPANY = "[STUDIO — your registered business name]";
const CONTACT_EMAIL = "[hello@yourdomain.com]";

export const LEGAL_PAGES: Record<string, LegalPage> = {
    terms: {
        slug: "terms",
        title: "Terms of Service",
        updated: "Draft — not yet reviewed",
        intro: `These terms govern your use of ${COMPANY} and any purchase made through it. By placing an order you accept them.`,
        sections: [
            {
                heading: "Orders and acceptance",
                body: [
                    "An order is an offer to buy. It is accepted once we confirm it by email, and a contract exists only from that point.",
                    "We may decline an order where an item is out of stock, a price is listed in error, or payment cannot be verified. Anything already charged is refunded in full.",
                ],
            },
            {
                heading: "Pricing and payment",
                body: [
                    "Prices are shown in [currency] and include [tax treatment]. Delivery charges, where they apply, are shown before you confirm.",
                    "Card payments are processed by Stripe. We never receive or store your card number.",
                ],
            },
            {
                heading: "Delivery",
                body: [
                    "Estimated delivery windows are given in good faith and are not guaranteed dates. Risk in the goods passes to you on delivery.",
                ],
            },
            {
                heading: "Your account",
                body: [
                    "You are responsible for keeping your password confidential and for activity carried out under your account.",
                    "We may suspend an account used for fraud, abuse, or any breach of these terms.",
                ],
            },
            {
                heading: "Liability",
                body: [
                    "Nothing here limits liability for death or personal injury caused by negligence, or for fraud.",
                    "Subject to that, our liability for any order is limited to the amount paid for it.",
                ],
            },
            {
                heading: "Governing law",
                body: [
                    "These terms are governed by the laws of [jurisdiction], and disputes are subject to the courts of [jurisdiction].",
                ],
            },
        ],
    },

    privacy: {
        slug: "privacy",
        title: "Privacy Policy",
        updated: "Draft — not yet reviewed",
        intro: `This explains what ${COMPANY} collects, why, and what you can ask us to do about it.`,
        sections: [
            {
                heading: "What we collect",
                body: [
                    "Account details: your name, email address, and password, which is stored only as a hash and is never readable by us.",
                    "Order details: the delivery address and phone number you provide, and what you bought.",
                    "Optional details: a profile photo, and a phone number if you add one.",
                    "Technical data: your IP address and browser agent, recorded with each session so you can sign out of other devices.",
                ],
            },
            {
                heading: "Why we hold it",
                body: [
                    "To fulfil orders and provide support — without an address there is nothing to deliver.",
                    "To keep your account secure and to detect abuse.",
                    "To meet accounting and tax obligations, which require order records to be kept for [retention period].",
                ],
            },
            {
                heading: "Who else sees it",
                body: [
                    "Stripe processes payments and receives what it needs to take one. Cloudinary stores uploaded images. Our email provider delivers the messages we send you.",
                    "We do not sell personal data, and we do not share it for advertising.",
                ],
            },
            {
                heading: "Your rights",
                body: [
                    `Ask for a copy of your data, correct it, or ask us to delete it by writing to ${CONTACT_EMAIL}.`,
                    "Deleting your account removes your profile. Order records are retained where the law requires it, and are detached from your profile.",
                ],
            },
            {
                heading: "Cookies",
                body: [
                    "A sign-in token is stored in your browser so you stay signed in. Removing it signs you out. We use no advertising or tracking cookies.",
                ],
            },
        ],
    },

    shipping: {
        slug: "shipping",
        title: "Shipping & Returns",
        updated: "Draft — not yet reviewed",
        intro: "How orders reach you, and what to do when something is not right.",
        sections: [
            {
                heading: "Dispatch",
                body: [
                    "Orders placed before [cut-off time] on a working day are dispatched the same day. Everything else goes out the next working day.",
                    "You receive a confirmation as soon as the order is accepted, and the status is visible in your account at any time.",
                ],
            },
            {
                heading: "Delivery times and cost",
                body: [
                    "Standard delivery within [region] takes [x–y] working days and costs [amount].",
                    "Delivery outside [region] takes [x–y] working days. Any customs duty is payable by you.",
                ],
            },
            {
                heading: "Returns",
                body: [
                    "You may return an unused item in its original packaging within [14] days of delivery for a full refund.",
                    `Start a return by emailing ${CONTACT_EMAIL} with your order number. Return postage is paid by you unless the item is faulty or was sent in error.`,
                    "Refunds are issued to the original payment method within [x] working days of the item reaching us.",
                ],
            },
            {
                heading: "Faulty or damaged items",
                body: [
                    "Tell us within [x] days of delivery and include a photograph. We cover return postage and either replace the item or refund it in full — your choice.",
                ],
            },
            {
                heading: "Cancelling an order",
                body: [
                    "An order can be cancelled from your account at any time before it ships. Once it has shipped, it becomes a return.",
                ],
            },
        ],
    },
};
