import type { FormEvent, KeyboardEvent } from "react";
import { getErrorMessage } from "../../lib/errors";
import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../../lib/api";
import AuthShell from "../../components/AuthShell";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

const CODE_LENGTH = 5;

export default function ResetPassword() {
    const t = useT();
    const navigate = useNavigate();
    const { state } = useLocation();

    const [email, setEmail] = useState<string>((state as { email?: string } | null)?.email ?? "");
    const [code, setCode] = useState<string[]>(Array<string>(CODE_LENGTH).fill(""));
    const [form, setForm] = useState<{ password: string; confirmPassword: string }>({
        password: "",
        confirmPassword: "",
    });
    const [visible, setVisible] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);
    const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

    const setDigit = (index: number, value: string) => {
        const digit = value.replace(/\D/g, "").slice(-1);
        setCode((current) => {
            const next = [...current];
            next[index] = digit;
            return next;
        });
        if (digit && index < CODE_LENGTH - 1) inputsRef.current[index + 1]?.focus();
    };

    const handleKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Backspace" && !code[index] && index > 0) {
            inputsRef.current[index - 1]?.focus();
        }
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);

        try {
            await api.resetPassword({
                email,
                forgetCode: code.join(""),
                password: form.password,
                confirmPassword: form.confirmPassword,
            });
            setDone(true);
        } catch (resetError) {
            setError(getErrorMessage(resetError));
        }
    };

    return (
        <>
            <AuthShell
                subtitle="Verify your identity and enter your new credentials below."
                tagline="Minimalism Defined."
                title={t("reset_password")}
            >
                <form className="space-y-stack-lg" onSubmit={submit}>
                    {!(state as { email?: string } | null)?.email && (
                        <div className="space-y-stack-sm">
                            <label className="font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                                
                                {t("email_address")}
                            </label>
                            <input
                                className="w-full px-4 py-4 font-body-main border border-outline-variant focus:outline-none focus:border-primary transition-all"
                                onChange={(event) => setEmail(event.target.value)}
                                required
                                type="email"
                                value={email}
                            />
                        </div>
                    )}

                    <div className="space-y-stack-sm">
                        <label className="font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                            
                            {t("verification_code")}
                        </label>
                        <div className="flex gap-3 justify-between">
                            {code.map((digit, index) => (
                                <input
                                    className="w-16 h-16 text-center text-display-md font-display-md border border-outline-variant bg-transparent transition-all focus:outline-none focus:border-primary"
                                    inputMode="numeric"
                                    key={index}
                                    maxLength={1}
                                    onChange={(event) => setDigit(index, event.target.value)}
                                    onKeyDown={handleKeyDown(index)}
                                    ref={(element) => {
                                        inputsRef.current[index] = element;
                                    }}
                                    type="text"
                                    value={digit}
                                />
                            ))}
                        </div>
                    </div>

                    {[
                        { field: "password", label: t("new_password") },
                        { field: "confirmPassword", label: t("confirm_password") },
                    ].map((input) => (
                        <div className="space-y-stack-sm" key={input.field}>
                            <label className="font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                                {input.label}
                            </label>
                            <div className="relative">
                                <input
                                    className="w-full px-stack-md py-4 font-body-main border border-outline-variant transition-all focus:outline-none focus:border-primary placeholder:text-outline-variant"
                                    onChange={(event) =>
                                        setForm((current) => ({ ...current, [input.field]: event.target.value }))
                                    }
                                    placeholder="••••••••"
                                    required
                                    type={visible ? "text" : "password"}
                                    value={form[input.field]}
                                />
                                <button
                                    className="absolute end-4 top-1/2 -translate-y-1/2 text-secondary hover:text-primary transition-colors"
                                    onClick={() => setVisible((current) => !current)}
                                    type="button"
                                >
                                    <Icon className="!text-sm" name={visible ? "visibility_off" : "visibility"} />
                                </button>
                            </div>
                        </div>
                    ))}

                    {error && (
                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                            {error}
                        </p>
                    )}

                    <div className="pt-stack-md">
                        <button
                            className="w-full py-4 bg-primary text-on-primary font-button-text text-button-text hover:opacity-90 active:scale-[0.98] transition-all duration-300"
                            type="submit"
                        >
                            
                            {t("update_password")}
                        </button>
                    </div>

                    <div className="text-center pt-stack-md">
                        <Link
                            className="font-label-micro text-label-micro text-secondary hover:text-primary transition-colors uppercase tracking-widest underline underline-offset-4"
                            to="/login"
                        >
                            
                            {t("back_to_login")}
                        </Link>
                    </div>
                </form>
            </AuthShell>

            {done && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-margin bg-on-background/20 backdrop-blur-sm transition-opacity duration-300">
                    <div className="bg-surface-container-lowest border border-outline-variant p-section-v-rhythm max-w-[480px] w-full text-center">
                        <Icon className="text-primary !text-6xl mb-stack-md" name="check_circle" />
                        <h3 className="font-display-md text-display-md text-primary mb-stack-sm">{t("password_updated")}</h3>
                        <p className="font-body-main text-body-main text-secondary mb-stack-lg">
                            
                            {t("your_password_has_been_successfully_reset_you_ca")}
                        </p>
                        <button
                            className="px-stack-lg py-4 bg-primary text-on-primary font-button-text text-button-text hover:opacity-90 transition-all"
                            onClick={() => navigate("/login", { replace: true })}
                            type="button"
                        >
                            
                            {t("proceed_to_login")}
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
