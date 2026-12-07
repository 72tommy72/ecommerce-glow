import type { FormEvent } from "react";
import { useState } from "react";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

const EMPTY = { name: "", email: "", subject: "", message: "" };

export default function Contact() {
    const t = useT();
    const [form, setForm] = useState(EMPTY);
    const [status, setStatus] = useState<{ sending: boolean; sent: boolean; error: string | null }>({
        sending: false,
        sent: false,
        error: null,
    });

    const update = (field: keyof typeof EMPTY) => (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => setForm((current) => ({ ...current, [field]: event.target.value }));

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setStatus({ sending: true, sent: false, error: null });

        try {
            await api.contact(form);
            setForm(EMPTY);
            setStatus({ sending: false, sent: true, error: null });
        } catch (error) {
            setStatus({ sending: false, sent: false, error: getErrorMessage(error) });
        }
    };

    return (
        <main className="pt-[120px] pb-section-v-rhythm px-margin max-w-max-width mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter">
                <header className="md:col-span-5">
                    <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block mb-stack-md">
                        
                        {t("contact")}
                    </span>
                    <h1 className="font-display-lg text-display-lg text-primary mb-stack-lg">
                        
                        {t("say_hello")}
                    </h1>
                    <p className="font-body-main text-body-main text-secondary leading-relaxed mb-stack-lg">
                        
                        {t("questions_about_an_order_a_piece_or_a_commission")}
                    </p>

                    <div className="space-y-stack-md border-t border-outline-variant pt-stack-lg">
                        <div className="flex items-center gap-3 text-secondary">
                            <Icon className="!text-base" name="schedule" />
                            <span className="font-body-main">{t("sunday_to_thursday_10_00_18_00")}</span>
                        </div>
                        <div className="flex items-center gap-3 text-secondary">
                            <Icon className="!text-base" name="local_shipping" />
                            <span className="font-body-main">
                                
                                {t("order_questions_are_answered_fastest_with_an_ord")}
                            </span>
                        </div>
                    </div>
                </header>

                <section className="md:col-span-7 md:col-start-7">
                    {status.sent ? (
                        <div className="border border-outline-variant p-section-v-rhythm text-center">
                            <Icon className="text-primary !text-[40px] mb-stack-md" name="check" />
                            <h2 className="font-display-md text-display-md text-primary mb-stack-sm">
                                
                                {t("message_sent")}
                            </h2>
                            <p className="font-body-main text-secondary mb-stack-lg">
                                
                                {t("thanks_for_writing_we_ll_reply_to_the_address_yo")}
                            </p>
                            <button
                                className="font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-primary pb-1 hover:opacity-70 transition-opacity"
                                onClick={() => setStatus({ sending: false, sent: false, error: null })}
                                type="button"
                            >
                                
                                {t("send_another")}
                            </button>
                        </div>
                    ) : (
                        <form className="space-y-stack-md" onSubmit={submit}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
                                <div className="space-y-2">
                                    <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block">
                                        
                                        {t("name")}
                                    </label>
                                    <input
                                        className="field-box"
                                        maxLength={60}
                                        minLength={2}
                                        onChange={update("name")}
                                        required
                                        type="text"
                                        value={form.name}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block">
                                        
                                        {t("email")}
                                    </label>
                                    <input
                                        className="field-box"
                                        onChange={update("email")}
                                        required
                                        type="email"
                                        value={form.email}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block">
                                    
                                    {t("subject")}
                                </label>
                                <input
                                    className="field-box"
                                    maxLength={120}
                                    minLength={3}
                                    onChange={update("subject")}
                                    required
                                    type="text"
                                    value={form.subject}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block">
                                    
                                    {t("message")}
                                </label>
                                <textarea
                                    className="field-box resize-none"
                                    maxLength={2000}
                                    minLength={10}
                                    onChange={update("message")}
                                    required
                                    rows={7}
                                    value={form.message}
                                />
                            </div>

                            {status.error && (
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                                    {status.error}
                                </p>
                            )}

                            <button
                                className="w-full md:w-auto px-12 py-4 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest hover:opacity-90 transition-opacity disabled:opacity-50"
                                disabled={status.sending}
                                type="submit"
                            >
                                {status.sending ? "Sending…" : "Send message"}
                            </button>
                        </form>
                    )}
                </section>
            </div>
        </main>
    );
}
