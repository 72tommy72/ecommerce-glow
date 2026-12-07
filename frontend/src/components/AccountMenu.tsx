import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";
import { useT } from "../context/LocaleContext";

const ITEMS = [
    { to: "/account/profile", label: "profile" },
    { to: "/orders", label: "orders" },
    { to: "/wishlist", label: "saved" },
    { to: "/account/security", label: "security" },
];

const initials = (name = ""): string =>
    name
        .split(" ")
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase();

/**
 * The avatar in the header. Signed out it is a plain link to the login screen;
 * signed in it opens the account menu, which is the only place in the
 * storefront that can end the session.
 */
export default function AccountMenu() {
    const t = useT();
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();
    const { pathname } = useLocation();

    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Close on a click elsewhere or on Escape
    useEffect(() => {
        if (!open) return undefined;

        const onPointerDown = (event: MouseEvent) => {
            if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setOpen(false);
        };

        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open]);

    // A navigation means the menu has done its job
    useEffect(() => setOpen(false), [pathname]);

    const signOut = async () => {
        setOpen(false);
        await logout();
        navigate("/", { replace: true });
    };

    const avatar = user?.profileImage?.url;

    if (!isAuthenticated) {
        return (
            <Link
                aria-label={t("sign_in")}
                className="hover:opacity-70 transition-opacity"
                title={t("sign_in")}
                to="/login"
            >
                <Icon className="text-primary !text-xl" name="person" />
            </Link>
        );
    }

    return (
        <div className="relative" ref={containerRef}>
            <button
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label={t("account_menu")}
                className="flex items-center hover:opacity-70 transition-opacity"
                onClick={() => setOpen((current) => !current)}
                type="button"
            >
                {avatar ? (
                    <span className="w-7 h-7 rounded-full overflow-hidden border border-outline-variant block">
                        <img alt={user?.userName ?? "Account"} className="w-full h-full object-cover" src={avatar} />
                    </span>
                ) : user?.userName ? (
                    <span className="w-7 h-7 rounded-full border border-outline-variant flex items-center justify-center font-label-micro text-[10px] text-primary">
                        {initials(user.userName)}
                    </span>
                ) : (
                    <Icon className="text-primary !text-xl" name="person" />
                )}
            </button>

            {open && (
                <div
                    className="absolute end-0 mt-3 w-56 bg-surface border border-outline-variant overflow-hidden z-50"
                    role="menu"
                >
                    <div className="px-4 py-3 border-b border-outline-variant">
                        <p className="font-body-main text-primary truncate">{user?.userName}</p>
                        <p className="font-label-micro text-label-micro text-secondary truncate">{user?.email}</p>
                    </div>

                    <div className="py-1">
                        {ITEMS.map((item) => (
                            <Link
                                className="block px-4 py-2 font-body-main text-secondary hover:text-primary hover:bg-surface-container-low transition-colors"
                                key={item.to}
                                role="menuitem"
                                to={item.to}
                            >
                                {t(item.label)}
                            </Link>
                        ))}

                        {user?.role === "admin" && (
                            <Link
                                className="block px-4 py-2 font-body-main text-secondary hover:text-primary hover:bg-surface-container-low transition-colors"
                                role="menuitem"
                                to="/admin"
                            >
                                
                                {t("admin_console_2")}
                            </Link>
                        )}
                    </div>

                    <button
                        className="w-full flex items-center gap-2 px-4 py-3 border-t border-outline-variant font-label-micro text-label-micro uppercase tracking-widest text-primary hover:bg-surface-container-low transition-colors"
                        onClick={signOut}
                        role="menuitem"
                        type="button"
                    >
                        <Icon className="!text-base" name="logout" />
                        
                        {t("sign_out_2")}
                    </button>
                </div>
            )}
        </div>
    );
}
