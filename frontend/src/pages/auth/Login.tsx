import type { ChangeEvent, FormEvent } from "react";
import type { SocialProvider } from "../../types/models";
import { getErrorMessage } from "../../lib/errors";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import AuthShell from "../../components/AuthShell";
import { useT } from "../../context/LocaleContext";

const PROVIDERS: { id: SocialProvider; label: string }[] = [
    { id: "google", label: "continue_with_google" },
    { id: "facebook", label: "continue_with_facebook" },
    { id: "twitter", label: "continue_with_x" },
];

export default function Login() {
    const t = useT();
    const navigate = useNavigate();
    const { state } = useLocation();
    const { login } = useAuth();

    const [form, setForm] = useState<{ email: string; password: string }>({ email: "", password: "" });
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const update =
        (field: "email" | "password") =>
        (event: ChangeEvent<HTMLInputElement>) =>
        setForm((current) => ({ ...current, [field]: event.target.value }));

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            await login(form);
            navigate(state?.from ?? "/", { replace: true });
        } catch (loginError) {
            setError(getErrorMessage(loginError));
            setSubmitting(false);
        }
    };

    return (
        <AuthShell
            footer={
                <div className="space-y-stack-sm">
                    <p className="text-secondary font-body-main">
                        
                        {t("don_t_have_an_account")}{" "}
                        <Link className="text-primary font-medium hover:underline underline-offset-4" to="/register">
                            
                            {t("sign_up")}
                        </Link>
                    </p>
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        <Link className="hover:text-primary transition-colors" to="/resend-activation">
                            
                            {t("need_a_new_activation_link")}
                        </Link>
                    </p>
                </div>
            }
            subtitle="Enter your credentials to access your account"
            title={t("welcome_back")}
        >
            <form className="space-y-stack-md" onSubmit={submit}>
                <div className="space-y-2">
                    <label className="font-label-micro text-label-micro text-on-surface-variant uppercase block" htmlFor="email">
                        
                        {t("email_address")}
                    </label>
                    <input
                        className="w-full px-4 py-3 bg-surface-container-lowest border border-outline-variant font-body-main text-on-surface placeholder:text-outline focus:outline-none focus:border-primary transition-all duration-300"
                        id="email"
                        onChange={update("email")}
                        placeholder={t("name_example_com")}
                        required
                        type="email"
                        value={form.email}
                    />
                </div>

                <div className="space-y-2">
                    <div className="flex justify-between items-end">
                        <label className="font-label-micro text-label-micro text-on-surface-variant uppercase block" htmlFor="password">
                            
                            {t("password")}
                        </label>
                        <Link
                            className="font-label-micro text-label-micro text-primary hover:underline underline-offset-4 transition-all"
                            to="/forgot-password"
                        >
                            
                            {t("forgot_password")}
                        </Link>
                    </div>
                    <input
                        className="w-full px-4 py-3 bg-surface-container-lowest border border-outline-variant font-body-main text-on-surface placeholder:text-outline focus:outline-none focus:border-primary transition-all duration-300"
                        id="password"
                        onChange={update("password")}
                        placeholder="••••••••"
                        required
                        type="password"
                        value={form.password}
                    />
                </div>

                {error && (
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                        {error}
                    </p>
                )}

                <button
                    className="w-full py-4 bg-primary text-on-primary font-button-text text-button-text hover:bg-on-surface-variant transition-colors duration-300 active:scale-[0.98] disabled:opacity-50"
                    disabled={submitting}
                    type="submit"
                >
                    {submitting ? "Signing in…" : "Sign In"}
                </button>

                <div className="relative py-stack-md flex items-center">
                    <div className="flex-grow border-t border-outline-variant" />
                    <span className="flex-shrink mx-4 font-label-micro text-label-micro text-secondary uppercase">{t("or")}</span>
                    <div className="flex-grow border-t border-outline-variant" />
                </div>

                <div className="space-y-3">
                    {PROVIDERS.map((provider) => (
                        <a
                            className="w-full py-3 px-4 flex items-center justify-center gap-3 bg-transparent border border-outline-variant font-button-text text-button-text text-on-surface hover:bg-surface-container-low transition-colors duration-200"
                            href={api.socialLoginUrl(provider.id)}
                            key={provider.id}
                        >
                            {t(provider.label)}
                        </a>
                    ))}
                </div>
            </form>
        </AuthShell>
    );
}
