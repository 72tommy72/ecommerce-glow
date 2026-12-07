import { NavLink, Outlet } from "react-router-dom";
import Icon from "./Icon";
import { useT } from "../context/LocaleContext";

const LINKS: { to: string; label: string }[] = [
    { to: "/account/profile", label: "profile" },
    { to: "/account/security", label: "security" },
    { to: "/orders", label: "orders" },
    { to: "/wishlist", label: "wishlist" },
];

/** Account area: a text-only vertical nav marked by a small black square. */
export default function AccountLayout() {
    const t = useT();
    return (
        <main className="pt-[120px] pb-section-v-rhythm px-margin max-w-max-width mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter">
                <aside className="md:col-span-3 lg:col-span-2">
                    <h1 className="font-display-mobile text-display-mobile mb-stack-lg tracking-tight">{t("account")}</h1>
                    <nav className="flex flex-col gap-4 sticky top-[140px]">
                        {LINKS.map((link) => (
                            <NavLink className="group" key={link.to} to={link.to}>
                                {({ isActive }) => (
                                    <span
                                        className={`flex items-center gap-3 ps-4 border-s-2 transition-colors ${
                                            isActive
                                                ? "border-primary text-primary font-medium"
                                                : "border-transparent text-secondary group-hover:text-primary"
                                        }`}
                                    >
                                        <Icon className="!text-[18px]" name={link.icon} />
                                        <span className="font-label-micro text-label-micro uppercase tracking-widest">
                                            {t(link.label)}
                                        </span>
                                    </span>
                                )}
                            </NavLink>
                        ))}
                    </nav>
                </aside>

                <section className="md:col-span-9 lg:col-span-10">
                    <Outlet />
                </section>
            </div>
        </main>
    );
}
