import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";
import { useT } from "../context/LocaleContext";

export default function Footer() {
    const t = useT();
    const [joined, setJoined] = useState(false);

    return (
        <footer className="w-full border-t border-outline-variant mt-section-v-rhythm bg-surface">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter px-margin py-section-v-rhythm max-w-max-width mx-auto">
                <div className="md:col-span-4">
                    <Link className="font-display-mobile text-display-mobile text-primary tracking-tighter mb-stack-md block" to="/">
                        
                        {t("studio")}
                    </Link>
                    <p className="text-secondary max-w-xs font-body-main">
                        
                        {t("curating_a_collection_of_essential_objects_desig")}
                    </p>
                </div>

                <div className="md:col-span-2 md:col-start-6">
                    <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-stack-md">{t("shop")}</h4>
                    <ul className="space-y-stack-sm font-body-main text-secondary">
                        <li><Link className="hover:text-primary transition-colors" to="/products?sort=-createdAt">{t("new_arrivals")}</Link></li>
                        <li><Link className="hover:text-primary transition-colors" to="/products?sort=-soldItems">{t("best_selling")}</Link></li>
                        <li><Link className="hover:text-primary transition-colors" to="/products">{t("all_products")}</Link></li>
                        <li><Link className="hover:text-primary transition-colors" to="/wishlist">{t("saved")}</Link></li>
                    </ul>
                </div>

                <div className="md:col-span-2">
                    <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-stack-md">{t("studio_2")}</h4>
                    <ul className="space-y-stack-sm font-body-main text-secondary">
                        <li><Link className="hover:text-primary transition-colors" to="/about">{t("our_story")}</Link></li>
                        <li><Link className="hover:text-primary transition-colors" to="/journal">{t("journal")}</Link></li>
                        <li><Link className="hover:text-primary transition-colors" to="/contact">{t("contact")}</Link></li>
                        <li><Link className="hover:text-primary transition-colors" to="/about">{t("sustainability")}</Link></li>
                    </ul>
                </div>

                <div className="md:col-span-3">
                    <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-primary mb-stack-md">{t("connect")}</h4>
                    <p className="text-secondary font-body-main mb-stack-md">
                        
                        {t("receive_editorial_updates_and_new_collection_rel")}
                    </p>
                    <form
                        className="flex border-b border-outline"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setJoined(true);
                        }}
                    >
                        <input
                            className="bg-transparent border-none focus:outline-none px-0 py-2 w-full font-body-main"
                            placeholder={t("email_address")}
                            required
                            type="email"
                        />
                        <button className="text-primary" type="submit">
                            <Icon name="arrow_forward" />
                        </button>
                    </form>
                    {joined && (
                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-stack-md">
                            
                            {t("thank_you_you_are_on_the_list")}
                        </p>
                    )}
                </div>
            </div>

            <div className="px-margin py-stack-lg border-t border-outline-variant max-w-max-width mx-auto flex flex-col md:flex-row justify-between items-center gap-stack-md">
                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                    
                    {t("n_2024_studio_all_rights_reserved")}
                </span>
                <div className="flex gap-gutter">
                    <Link className="font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors" to="/terms">{t("terms")}</Link>
                    <Link className="font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors" to="/shipping">{t("shipping")}</Link>
                    <Link className="font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors" to="/privacy">{t("privacy")}</Link>
                </div>
            </div>
        </footer>
    );
}
