import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import Icon from "./Icon";
import SearchBox from "./SearchBox";
import ThemeToggle from "./ThemeToggle";
import LocaleToggle from "./LocaleToggle";
import AccountMenu from "./AccountMenu";
import { useT } from "../context/LocaleContext";

const linkBase =
    "font-label-micro text-label-micro uppercase tracking-[0.12em] transition-colors";
const activeLink = "text-primary border-b border-accent pb-1";
const idleLink = "text-secondary hover:text-primary";

export default function TopNav() {
    const t = useT();
    const { user } = useAuth();
    const { count } = useCart();

    /**
     * The header sits over the hero photograph until the page moves, then
     * takes a surface so the links stay legible against the content beneath.
     */
    const [scrolled, setScrolled] = useState(() => window.scrollY > 8);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <header
            className={`fixed top-0 w-full z-50 transition-[background-color,border-color,backdrop-filter] duration-500 ${
                scrolled
                    ? "bg-surface/85 backdrop-blur-md border-b border-outline-variant"
                    : "bg-transparent border-b border-transparent"
            }`}
        >
            <nav className="flex justify-between items-center px-margin py-stack-md max-w-max-width mx-auto">
                <div className="flex items-center gap-stack-lg">
                    <Link className="font-display-md text-display-md tracking-[0.18em] uppercase text-primary" to="/">
                        
                        {t("studio")}
                    </Link>
                    <div className="hidden md:flex gap-stack-lg">
                        <NavLink className={({ isActive }) => `${linkBase} ${isActive ? activeLink : idleLink}`} to="/products">
                            
                            {t("shop")}
                        </NavLink>
                        <NavLink className={({ isActive }) => `${linkBase} ${isActive ? activeLink : idleLink}`} to="/orders">
                            
                            {t("orders")}
                        </NavLink>
                        <NavLink className={({ isActive }) => `${linkBase} ${isActive ? activeLink : idleLink}`} to="/wishlist">
                            
                            {t("saved")}
                        </NavLink>
                        <NavLink className={({ isActive }) => `${linkBase} ${isActive ? activeLink : idleLink}`} to="/journal">
                            
                            {t("journal")}
                        </NavLink>
                    </div>
                </div>

                <div className="flex items-center gap-gutter">
                    <SearchBox />

                    <ThemeToggle />
                    <LocaleToggle />

                    {user?.role === "admin" && (
                        <Link className="hover:opacity-70 transition-opacity" title={t("admin_console_2")} to="/admin">
                            <Icon className="text-primary !text-xl" name="dashboard" />
                        </Link>
                    )}

                    <AccountMenu />

                    <Link className="relative hover:opacity-70 transition-opacity" to="/cart">
                        <Icon className="text-primary !text-xl" name="shopping_bag" />
                        {count > 0 && (
                            <span className="absolute -top-1 -right-1 bg-primary text-on-primary text-[9px] w-4 h-4 flex items-center justify-center rounded-full">
                                {count}
                            </span>
                        )}
                    </Link>
                </div>
            </nav>
        </header>
    );
}
