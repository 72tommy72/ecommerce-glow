import type { FormEvent } from "react";
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import AuthShell from "../../components/AuthShell";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

/**
 * Registering again with an unconfirmed address re-sends the activation link.
 * That works, but nobody guesses it — this gives the behaviour a front door.
 */
export default function ResendActivation() {
    const t = useT();
    const [email, setEmail] = useState("");
    const [status, setStatus] = useState<{ sending: boolean; done: boolean; error: string | null }>({
        sending: false,
        done: false,
        error: null,
    });

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setStatus({ sending: true, done: false, error: null });

        try {
            await api.resendActivation(email);
            setStatus({ sending: false, done: true, error: null });
        } catch (error) {
            setStatus({ sending: false, done: false, error: getErrorMessage(error) });
        }
    };

    if (status.done) {
        return (
            <AuthShell title="">
                <div className="text-center">
                    <div className="flex justify-center mb-stack-lg">
                        <div className="w-16 h-16 rounded-full border border-outline-variant flex items-center justify-center">
                            <Icon className="text-primary !text-[32px]" name="mail" />
                        </div>
                    </div>
                    <h2 className="font-display-md text-display-md text-on-surface mb-stack-md">
                        
                        {t("link_on_its_way")}
                    </h2>
                    <p className="font-body-main text-secondary leading-relaxed">
                        
                        {t("if_that_address_belongs_to_an_account_that_is_st")}
                    </p>
                    <div className="mt-stack-lg pt-stack-md border-t border-outline-variant">
                        <Link
                            className="font-button-text text-button-text text-primary hover:underline underline-offset-8"
                            to="/login"
                        >
                            
                            {t("go_to_sign_in")}
                        </Link>
                    </div>
                </div>
            </AuthShell>
        );
    }

    return (
        <AuthShell
            footer={
                <p className="font-body-main text-secondary">
                    
                    {t("already_activated")}{" "}
                    <Link className="text-primary font-medium hover:underline underline-offset-4" to="/login">
                        
                        {t("sign_in")}
                    </Link>
                </p>
            }
            subtitle="We'll send a new activation link to your address."
            tagline="Minimalism Defined."
            title={t("resend_activation")}
        >
            <form className="space-y-stack-md" onSubmit={submit}>
                <div className="flex flex-col space-y-stack-sm">
                    <label className="font-label-micro text-label-micro uppercase text-on-surface-variant">
                        
                        {t("email_address")}
                    </label>
                    <input
                        className="w-full h-12 px-4 border border-outline-variant bg-surface font-body-main focus:outline-none focus:border-primary transition-all duration-200"
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder={t("name_example_com")}
                        required
                        type="email"
                        value={email}
                    />
                </div>

                {status.error && (
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                        {status.error}
                    </p>
                )}

                <button
                    className="w-full h-14 bg-primary text-on-primary font-button-text text-button-text hover:opacity-90 transition-all duration-300 disabled:opacity-50"
                    disabled={status.sending}
                    type="submit"
                >
                    {status.sending ? "Sending…" : "Send new link"}
                </button>
            </form>
        </AuthShell>
    );
}
