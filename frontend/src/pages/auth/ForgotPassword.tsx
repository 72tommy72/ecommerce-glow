import type { FormEvent } from "react";
import { getErrorMessage } from "../../lib/errors";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../lib/api";
import AuthShell from "../../components/AuthShell";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

export default function ForgotPassword() {
    const t = useT();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            await api.forgetPassword(email);
            // the reset screen needs the address the code was sent to
            navigate("/reset-password", { state: { email } });
        } catch (requestError) {
            setError(getErrorMessage(requestError));
            setSubmitting(false);
        }
    };

    return (
        <AuthShell
            subtitle="Enter the email address associated with your account to receive instructions."
            tagline="Editorial Aesthetics & Utility"
            title={t("reset_password_2")}
        >
            <form className="space-y-stack-md" onSubmit={submit}>
                <div className="flex flex-col space-y-stack-sm">
                    <label className="font-label-micro text-label-micro uppercase text-on-surface-variant" htmlFor="email">
                        
                        {t("email_address")}
                    </label>
                    <input
                        className="w-full h-12 px-4 border border-outline-variant bg-surface font-body-main focus:outline-none focus:border-primary transition-all duration-200"
                        id="email"
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder={t("name_example_com")}
                        required
                        type="email"
                        value={email}
                    />
                </div>

                <div className="flex items-start gap-3 py-2">
                    <Icon className="text-secondary !text-[18px] mt-0.5" name="info" />
                    <p className="font-label-micro text-label-micro text-secondary leading-relaxed uppercase tracking-wide">
                        
                        {t("a_5_digit_verification_code_will_be_sent_to_your")}
                    </p>
                </div>

                {error && (
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                        {error}
                    </p>
                )}

                <button
                    className="w-full h-14 bg-primary text-on-primary font-button-text text-button-text hover:opacity-90 transition-all duration-300 flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
                    disabled={submitting}
                    type="submit"
                >
                    <span>{submitting ? "Sending…" : "Send Reset Code"}</span>
                    <Icon className="!text-[18px] ms-2" name="arrow_forward" />
                </button>

                <div className="pt-stack-md border-t border-outline-variant text-center">
                    <Link
                        className="font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors inline-flex items-center gap-1"
                        to="/login"
                    >
                        <Icon className="!text-[14px] me-1" name="arrow_back" />
                        <span>{t("back_to_login")}</span>
                    </Link>
                </div>
            </form>
        </AuthShell>
    );
}
