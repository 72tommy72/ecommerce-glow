import type { ChangeEvent, FormEvent } from "react";
import { getErrorMessage } from "../../lib/errors";
interface ProfileForm {
    userName: string;
    phone: string;
    gender: string;
}
import { useEffect, useRef, useState } from "react";
import api from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

const GENDERS = ["male", "female"];

export default function Profile() {
    const t = useT();
    const { user, refresh } = useAuth();
    const fileRef = useRef<HTMLInputElement>(null);

    const [form, setForm] = useState<ProfileForm>({ userName: "", phone: "", gender: "" });
    const [avatar, setAvatar] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!user) return;
        setForm({ userName: user.userName ?? "", phone: user.phone ?? "", gender: user.gender ?? "" });
        setAvatar(user.profileImage?.url ?? null);
    }, [user]);

    const update =
        (field: keyof ProfileForm) =>
        (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setForm((current) => ({ ...current, [field]: event.target.value }));

    const uploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const data = new FormData();
        data.append("profileImage", file);

        try {
            const updated = await api.updateProfileImage(data);
            setAvatar(updated?.data?.profileImage?.url ?? avatar);
            await refresh();
            setMessage("Photo updated");
        } catch (error) {
            setMessage(getErrorMessage(error));
        }
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setMessage(null);
        setSaving(true);

        // only send the fields that actually carry a value
        const payload = Object.fromEntries(Object.entries(form).filter(([, value]) => value));

        try {
            await api.updateProfile(payload);
            await refresh();
            setMessage("Profile saved");
        } catch (error) {
            setMessage(getErrorMessage(error));
        } finally {
            setSaving(false);
        }
    };

    if (!user) return <Loading label={t("loading_profile")} />;

    return (
        <div className="bg-surface-container-lowest border border-outline-variant p-stack-lg md:p-12">
            <header className="mb-section-v-rhythm text-center">
                <h1 className="font-display-md text-display-md mb-stack-lg">{t("account_profile")}</h1>
                <div className="relative inline-block">
                    <div className="w-24 h-24 rounded-full border border-outline-variant bg-surface-container overflow-hidden mx-auto mb-stack-md">
                        {avatar ? (
                            <img alt={user.userName} className="w-full h-full object-cover grayscale" src={avatar} />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center">
                                <Icon className="text-outline" name="person" />
                            </div>
                        )}
                    </div>
                    <button
                        className="font-label-micro text-label-micro uppercase tracking-widest text-primary underline underline-offset-4 hover:opacity-70 transition-opacity block mx-auto"
                        onClick={() => fileRef.current?.click()}
                        type="button"
                    >
                        
                        {t("upload")}
                    </button>
                    <input accept="image/*" className="hidden" onChange={uploadAvatar} ref={fileRef} type="file" />
                </div>
            </header>

            <form className="space-y-stack-lg max-w-xl mx-auto" onSubmit={submit}>
                <div className="flex flex-col gap-2">
                    <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        
                        {t("username")}
                    </label>
                    <input
                        className="border border-outline-variant bg-transparent px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all"
                        onChange={update("userName")}
                        placeholder={t("enter_username")}
                        type="text"
                        value={form.userName}
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        
                        {t("phone_number")}
                    </label>
                    <input
                        className="border border-outline-variant bg-transparent px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all"
                        onChange={update("phone")}
                        placeholder="01012345678"
                        type="tel"
                        value={form.phone}
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <label className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        
                        {t("gender")}
                    </label>
                    <div className="relative">
                        <select
                            className="w-full appearance-none border border-outline-variant bg-transparent px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all"
                            onChange={update("gender")}
                            value={form.gender}
                        >
                            <option value="">{t("select_option")}</option>
                            {GENDERS.map((gender) => (
                                <option key={gender} value={gender}>
                                    {gender}
                                </option>
                            ))}
                        </select>
                        <div className="absolute inset-y-0 end-0 flex items-center pe-4 pointer-events-none">
                            <Icon className="text-secondary !text-[18px]" name="expand_more" />
                        </div>
                    </div>
                </div>

                {message && (
                    <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                        {message}
                    </p>
                )}

                <div className="pt-stack-lg flex justify-end">
                    <button
                        className="bg-primary text-on-primary font-button-text text-button-text py-4 px-12 hover:opacity-90 transition-opacity disabled:opacity-50"
                        disabled={saving}
                        type="submit"
                    >
                        {saving ? "Saving…" : "Save"}
                    </button>
                </div>
            </form>
        </div>
    );
}
