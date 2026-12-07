import { AppError } from "../../shared/appError.js";
import { env } from "../../config/env.js";
import { isMailConfigured, sendEmail } from "../../shared/services/email.service.js";

export interface ContactInput {
    name: string;
    email: string;
    subject: string;
    message: string;
}

/** Escapes user input before it goes into the HTML body of the mail. */
const escapeHtml = (value: string): string =>
    value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

const buildBody = ({ name, email, subject, message }: ContactInput): string => `
    <div style="font-family: system-ui, sans-serif; color: #111111; line-height: 1.6;">
        <h2 style="font-weight: 600; letter-spacing: -0.02em;">New message from the site</h2>
        <p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;</p>
        <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
        <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;" />
        <p style="white-space: pre-wrap;">${escapeHtml(message)}</p>
    </div>
`;

/**
 * Forwards a contact form to the shop mailbox.
 *
 * The reply-to is the visitor, but the envelope sender stays the configured
 * account — sending as the visitor would be spoofing and gets rejected.
 */
const submit = async (input: ContactInput): Promise<boolean> => {
    if (!isMailConfigured()) {
        throw AppError.internal("Messaging is unavailable right now — please email us directly");
    }

    const delivered = await sendEmail({
        to: env.mail.user as string,
        subject: `[Contact] ${input.subject}`,
        html: buildBody(input),
        replyTo: input.email,
    });

    if (!delivered) {
        throw AppError.internal("Your message could not be sent — please try again shortly");
    }

    return true;
};

export const contactService = { submit };
