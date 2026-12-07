import type { ChangeEvent, FormEvent } from "react";
import { getErrorMessage } from "../../lib/errors";
interface SecurityForm {
    oldPassword: string;
    newPassword: string;
    confirmPassword: string;
}
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { clearToken } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useT } from "../../context/LocaleContext";

export default function Security() {
    const t = useT();
    const navigate = useNavigate();
    const { logout } = useAuth();

    const [form, setForm] = useState<SecurityForm>({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
    });
    const [message, setMessage] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const update =
        (field: keyof SecurityForm) =>
        (event: ChangeEvent<HTMLInputElement>) =>
        setForm((current) => ({ ...current, [field]: event.target.value }));

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setMessage(null);
        setSubmitting(true);

        try {
            await api.changePassword(form);
            // the API invalidates every token after a password change
            clearToken();
            navigate("/login", { replace: true });
        } catch (error) {
            setMessage(getErrorMessage(error));
            setSubmitting(false);
        }
    };

    const signOutEverywhere = async () => {
        try {
            await api.logoutAll();
            clearToken();
            navigate("/login", { replace: true });
        } catch (error) {
            setMessage(getErrorMessage(error));
        }
    };

    const deleteAccount = async () => {
        if (!window.confirm("Delete your account? This cannot be undone.")) return;

        try {
            await api.deleteAccount();
            await logout();
            navigate("/", { replace: true });
        } catch (error) {
            setMessage(getErrorMessage(error));
        }
    };

    return (
        <div className="bg-surface-container-lowest border border-outline-variant p-stack-lg md:p-12 space-y-section-v-rhythm">
            <div className="max-w-xl">
                <h2 className="font-display-md text-display-md mb-2">{t("security_settings")}</h2>
                <p className="font-body-main text-secondary mb-stack-lg">
                    
                    {t("manage_your_account_password_and_security_prefer")}
                </p>

                <form className="space-y-6" onSubmit={submit}>
                    <div className="space-y-2">
                        <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block">
                            
                            {t("current_password")}
                        </label>
                        <input
                            className="w-full bg-surface-container-lowest border border-outline-variant p-3 font-body-main focus:outline-none focus:border-primary transition-colors"
                            onChange={update("oldPassword")}
                            placeholder="••••••••"
                            required
                            type="password"
                            value={form.oldPassword}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
                        {(
                            [
                                { field: "newPassword", label: t("new_password") },
                                { field: "confirmPassword", label: t("confirm_new_password") },
                            ] as { field: keyof SecurityForm; label: string }[]
                        ).map((input) => (
                            <div className="space-y-2" key={input.field}>
                                <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block">
                                    {input.label}
                                </label>
                                <input
                                    className="w-full bg-surface-container-lowest border border-outline-variant p-3 font-body-main focus:outline-none focus:border-primary transition-colors"
                                    onChange={update(input.field)}
                                    placeholder="••••••••"
                                    required
                                    type="password"
                                    value={form[input.field]}
                                />
                            </div>
                        ))}
                    </div>

                    {message && (
                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                            {message}
                        </p>
                    )}

                    <div className="pt-4">
                        <button
                            className="bg-primary text-on-primary font-button-text text-button-text px-8 py-4 hover:opacity-90 transition-opacity active:scale-[0.98] disabled:opacity-50"
                            disabled={submitting}
                            type="submit"
                        >
                            {submitting ? "Updating…" : "Update Password"}
                        </button>
                    </div>
                </form>
            </div>

            <div className="pt-section-v-rhythm border-t border-outline-variant">
                <h3 className="font-label-micro text-label-micro uppercase tracking-[0.2em] text-error mb-stack-lg">
                    
                    {t("danger_zone")}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
                    <div className="p-stack-md border border-outline-variant flex justify-between items-center bg-surface-container-lowest gap-stack-md">
                        <div>
                            <h4 className="font-body-main font-medium">{t("session_management")}</h4>
                            <p className="text-xs text-secondary mt-1">{t("end_all_active_sessions_on_other_devices")}</p>
                        </div>
                        <button
                            className="text-[var(--c-error)] font-button-text text-button-text hover:underline underline-offset-4 whitespace-nowrap"
                            onClick={signOutEverywhere}
                            type="button"
                        >
                            
                            {t("sign_out_of_all_devices")}
                        </button>
                    </div>

                    <div className="p-stack-md border border-outline-variant flex justify-between items-center bg-surface-container-lowest gap-stack-md">
                        <div>
                            <h4 className="font-body-main font-medium">{t("account_deletion")}</h4>
                            <p className="text-xs text-secondary mt-1">{t("permanently_remove_your_data_and_access")}</p>
                        </div>
                        <button
                            className="text-[var(--c-error)] font-button-text text-button-text hover:underline underline-offset-4 whitespace-nowrap"
                            onClick={deleteAccount}
                            type="button"
                        >
                            
                            {t("delete_account")}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
