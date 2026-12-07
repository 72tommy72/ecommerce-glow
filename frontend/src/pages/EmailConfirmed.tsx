import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import { useT } from "../context/LocaleContext";

/** Landing page for the activation link (CONFIRM_EMAIL_REDIRECT_URL). */
export default function EmailConfirmed() {
    const t = useT();
    return (
        <main className="min-h-[70vh] flex flex-col items-center justify-center p-margin pt-[120px]">
            <div className="text-center space-y-stack-lg max-w-sm">
                <div className="flex justify-center">
                    <Icon className="text-primary !text-[64px]" name="check" />
                </div>
                <div className="space-y-stack-sm">
                    <h1 className="font-display-lg text-display-lg text-primary">{t("email_confirmed")}</h1>
                    <p className="font-body-main text-body-main text-secondary">
                        
                        {t("your_account_is_now_active_you_can_manage_your_p")}
                    </p>
                </div>
                <div className="flex flex-col gap-stack-md items-center">
                    <Link
                        className="inline-block font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-primary pb-1 hover:opacity-70 transition-opacity"
                        to="/login"
                    >
                        
                        {t("sign_in")}
                    </Link>
                    <Link
                        className="inline-block font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors"
                        to="/products"
                    >
                        
                        {t("back_to_shop")}
                    </Link>
                </div>
            </div>
        </main>
    );
}
