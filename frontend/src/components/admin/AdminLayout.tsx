import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Icon from "../Icon";
import ThemeToggle from "../ThemeToggle";
import LocaleToggle from "../LocaleToggle";
import { useT } from "../../context/LocaleContext";

interface NavItem {
    to: string;
    label: string;
    icon: string;
    end?: boolean;
}

/**
 * Eighteen destinations is past the point where a flat list scans, so they are
 * grouped by the job being done rather than listed alphabetically.
 */
const NAV: Array<{ group: string | null; items: NavItem[] }> = [
    {
        group: null,
        items: [{ to: "/admin", label: "dashboard", icon: "dashboard", end: true }],
    },
    {
        group: "sell",
        items: [
            { to: "/admin/products", label: "products", icon: "inventory_2" },
            { to: "/admin/catalog", label: "catalog", icon: "category" },
            { to: "/admin/coupons", label: "coupons", icon: "sell" },
            { to: "/admin/giftcards", label: "gift_cards", icon: "card_giftcard" },
        ],
    },
    {
        group: "fulfil",
        items: [
            { to: "/admin/orders", label: "orders", icon: "shopping_cart" },
            { to: "/admin/returns", label: "returns", icon: "assignment_return" },
        ],
    },
    {
        group: "people",
        items: [
            { to: "/admin/users", label: "customers", icon: "group" },
            { to: "/admin/reviews", label: "reviews", icon: "reviews" },
            { to: "/admin/journal", label: "journal", icon: "article" },
        ],
    },
    {
        group: "insight",
        items: [
            { to: "/admin/reports", label: "reports", icon: "monitoring" },
            { to: "/admin/audit", label: "audit_log", icon: "history" },
            { to: "/admin/notifications", label: "notifications", icon: "outgoing_mail" },
        ],
    },
    {
        group: "configure",
        items: [
            { to: "/admin/shipping", label: "delivery", icon: "local_shipping" },
            { to: "/admin/tax", label: "tax", icon: "receipt_long" },
            { to: "/admin/settings", label: "settings", icon: "settings" },
        ],
    },
];

const TITLES: Record<string, string> = {
    "/admin": "Overview",
    "/admin/products": "Products",
    "/admin/orders": "Order Registry",
    "/admin/products/new": "Products / Add New Product",
    "/admin/catalog": "Inventory Management",
    "/admin/coupons": "Promotion Codes",
    "/admin/users": "User Management",
    "/admin/reviews": "Reviews Moderation",
    "/admin/orders/:orderId": "Order Detail",
    "/admin/journal": "Journal",
    "/admin/returns": "Returns",
    "/admin/shipping": "Delivery Configuration",
    "/admin/tax": "Tax Management",
    "/admin/settings": "Store Settings",
    "/admin/giftcards": "Gift Cards",
    "/admin/reports": "Reports",
    "/admin/audit": "Audit Log",
    "/admin/notifications": "Notification History",
};

/** Admin console shell: fixed 240px sidebar plus a thin top bar. */
export default function AdminLayout() {
    const t = useT();
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const { pathname } = useLocation();

    const signOut = async () => {
        await logout();
        navigate("/login", { replace: true });
    };

    return (
        <div className="font-body-main text-body-main">
            <nav className="fixed start-0 top-0 h-full w-[240px] bg-surface border-e border-outline-variant flex flex-col py-margin px-6 gap-stack-lg z-50">
                <div className="flex flex-col gap-1">
                    <Link className="font-display-md text-display-md tracking-tighter text-primary" to="/">
                        
                        {t("studio")}
                    </Link>
                    <span className="font-label-micro text-label-micro text-secondary uppercase tracking-widest">
                        
                        {t("admin_console")}
                    </span>
                </div>

                <div className="flex flex-col gap-1 mt-4 flex-1 overflow-y-auto">
                    {NAV.map((section) => (
                        <div className="flex flex-col gap-1" key={section.group ?? "root"}>
                            {section.group && (
                                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary px-3 mt-4 mb-1">
                                    {t(section.group)}
                                </span>
                            )}
                            {section.items.map((item) => (
                                <NavLink
                                    className={({ isActive }) =>
                                        `flex items-center gap-3 py-2 px-3 transition-colors ${
                                            isActive
                                                ? "text-primary font-bold"
                                                : "text-secondary hover:text-primary"
                                        }`
                                    }
                                    end={item.end}
                                    key={item.to}
                                    to={item.to}
                                >
                                    <Icon className="!text-[20px]" name={item.icon} />
                                    <span className="font-body-main">{t(item.label)}</span>
                                </NavLink>
                            ))}
                        </div>
                    ))}

                    <div className="flex items-center gap-3 py-2 px-3">
                        <ThemeToggle />
                        <LocaleToggle />
                        <span className="font-body-main text-secondary">{t("theme")}</span>
                    </div>

                    <Link
                        className="flex items-center gap-3 py-2 px-3 text-secondary hover:text-primary transition-colors"
                        to="/products"
                    >
                        <Icon name="storefront" />
                        <span className="font-body-main">{t("storefront")}</span>
                    </Link>
                </div>

                <div className="mt-auto pt-margin border-t border-outline-variant">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center shrink-0">
                            {user?.profileImage?.url ? (
                                <img alt={user.userName} className="w-full h-full object-cover" src={user.profileImage.url} />
                            ) : (
                                <Icon className="text-secondary !text-base" name="person" />
                            )}
                        </div>
                        <div className="flex flex-col">
                            <span className="font-label-micro text-primary uppercase">{user?.userName ?? "Admin"}</span>
                            <button
                                className="text-[12px] text-secondary hover:text-primary transition-colors text-start"
                                onClick={signOut}
                                type="button"
                            >
                                
                                {t("sign_out")}
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            <header className="fixed top-0 end-0 w-[calc(100%-240px)] h-16 bg-surface border-b border-outline-variant flex justify-between items-center px-gutter z-40">
                <h1 className="font-display-md text-[20px] font-bold text-primary">
                    {TITLES[pathname] ?? "Admin"}
                </h1>

                <div className="flex items-center gap-gutter">
                    <div className="relative">
                        <Icon className="text-secondary" name="notifications" />
                        <span className="absolute top-0 end-0 w-2 h-2 bg-primary rounded-full" />
                    </div>
                    <div className="h-6 w-[1px] bg-outline-variant" />
                    <Link
                        className="bg-primary text-on-primary px-4 py-2 font-button-text text-button-text flex items-center gap-2"
                        to="/admin/products/new"
                    >
                        <Icon className="!text-[18px]" name="add" />
                        
                        {t("new_product")}
                    </Link>
                </div>
            </header>

            <main className="ms-[240px] mt-16 p-gutter min-h-screen">
                <Outlet />
            </main>
        </div>
    );
}
