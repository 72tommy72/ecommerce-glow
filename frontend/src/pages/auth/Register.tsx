import type { ChangeEvent, FormEvent } from "react";
import { getErrorMessage } from "../../lib/errors";
interface RegisterForm {
    userName: string;
    email: string;
    password: string;
    confirmPassword: string;
}
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/api";
import AuthShell from "../../components/AuthShell";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

const FIELDS: { field: keyof RegisterForm; label: string; type: string; placeholder: string }[] = [
    { field: "userName", label: "username", type: "text", placeholder: "johndoe" },
    { field: "email", label: "email_address", type: "email", placeholder: "email@studio.com" },
    { field: "password", label: "password", type: "password", placeholder: "••••••••" },
    { field: "confirmPassword", label: "confirm_password", type: "password", placeholder: "••••••••" },
];

export default function Register() {
    const t = useT();
    const [form, setForm] = useState<RegisterForm>({
        userName: "",
        email: "",
        password: "",
        confirmPassword: "",
    });
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState<{ emailSent: boolean; message: string } | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const update =
        (field: keyof RegisterForm) =>
        (event: ChangeEvent<HTMLInputElement>) =>
        setForm((current) => ({ ...current, [field]: event.target.value }));

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            const result = await api.register(form);
            setDone({ emailSent: result.emailSent !== false, message: result.message });
        } catch (registerError) {
            setError(getErrorMessage(registerError));
        } finally {
            setSubmitting(false);
        }
    };

    if (done) {
        // The account is created before the activation mail is attempted, so a
        // failed delivery still means "signed up" — say so rather than sending
        // the person to an inbox that will stay empty.
        return (
            <AuthShell title="">
                <div className="text-center">
                    <div className="flex justify-center mb-stack-lg">
                        <div className="w-16 h-16 rounded-full border border-outline-variant flex items-center justify-center">
                            <Icon className="text-primary !text-[32px]" name={done.emailSent ? "mail" : "schedule"} />
                        </div>
                    </div>
                    <h2 className="font-display-md text-display-md text-on-surface mb-stack-md">
                        {done.emailSent ? "Check your inbox." : "Account created."}
                    </h2>
                    <p className="font-body-main text-secondary leading-relaxed">
                        {done.emailSent
                            ? "We've sent a verification link to your email. Please follow the instructions to complete your registration."
                            : done.message}
                    </p>
                    <div className="mt-stack-lg pt-stack-md border-t border-outline-variant">
                        <Link className="font-button-text text-button-text text-primary hover:underline underline-offset-8" to="/login">
                            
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
                    
                    {t("already_have_an_account")}{" "}
                    <Link className="text-primary font-medium hover:underline underline-offset-4" to="/login">
                        
                        {t("sign_in")}
                    </Link>
                </p>
            }
            subtitle="Enter your details to join the STUDIO ecosystem."
            title={t("create_account")}
        >
            <form className="space-y-stack-md" onSubmit={submit}>
                {FIELDS.map((input) => (
                    <div className="space-y-1" key={input.field}>
                        <label className="font-label-micro text-label-micro text-outline uppercase">{t(input.label)}</label>
                        <input
                            className="w-full bg-transparent border border-outline-variant px-4 py-3 focus:outline-none focus:border-primary font-body-main placeholder:text-outline-variant"
                            onChange={update(input.field)}
                            placeholder={input.placeholder}
                            required
                            type={input.type}
                            value={form[input.field]}
                        />
                    </div>
                ))}

                {error && (
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                        {error}
                    </p>
                )}

                <div className="pt-stack-md">
                    <button
                        className="w-full bg-primary text-on-primary py-4 font-button-text text-button-text hover:opacity-90 transition-opacity active:scale-[0.98] disabled:opacity-50"
                        disabled={submitting}
                        type="submit"
                    >
                        {submitting ? "Creating…" : "Create Account"}
                    </button>
                </div>
            </form>
        </AuthShell>
    );
}
