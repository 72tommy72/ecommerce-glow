import nodemailer from "nodemailer";
import { env } from "../../config/env.js";

export interface MailAttachment {
    path: string;
    contentType?: string;
    filename?: string;
}

export interface MailInput {
    to: string;
    subject: string;
    html?: string;
    /** Where replies should go when it is not the configured mailbox. */
    replyTo?: string;
    attachments?: MailAttachment[];
}

/** Gmail credentials are optional, so nothing should reach nodemailer without them. */
export const isMailConfigured = (): boolean =>
    Boolean(env.mail.user && env.mail.password);

const createTransporter = () =>
    nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: env.mail.user,
            pass: env.mail.password,
        },
    });

/** Sends an e-mail and reports whether the provider accepted it. */
export const sendEmail = async ({
    to,
    subject,
    html,
    replyTo,
    attachments,
}: MailInput): Promise<boolean> => {
    if (!isMailConfigured()) {
        console.warn(`⚠️  EMAIL / PASS are not set — no mail sent to ${to} ("${subject}")`);
        return false;
    }

    try {
        const transporter = createTransporter();
        const info = await transporter.sendMail({
            from: env.mail.user,
            to,
            subject,
            html,
            ...(replyTo ? { replyTo } : {}),
            attachments,
        });

        return Boolean(info?.accepted?.length);
    } catch (error) {
        console.error("❌ Failed to send email:", (error as Error).message);
        return false;
    }
};
