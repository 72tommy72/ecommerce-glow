import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatDate, formatPrice } from "../../lib/format";
import type { User, UserRole } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import SlideOver from "../../components/admin/SlideOver";
import { adminInputClass } from "../../components/admin/AdminField";
import { useT } from "../../context/LocaleContext";

/**
 * The distinction between these is what stops the person who writes product
 * copy from being able to issue refunds, so each one states what it grants.
 */
const ROLES: Array<{ value: UserRole; label: string; description: string }> = [
    { value: "user", label: "customer", description: "shops_and_manages_only_their_own_account" },
    {
        value: "catalogue",
        label: "catalogue",
        description: "edits_products_categories_brands_and_stock_no_ac",
    },
    {
        value: "support",
        label: "support",
        description: "reads_orders_moves_order_status_decides_returns",
    },
    {
        value: "finance",
        label: "finance",
        description: "refunds_payments_adjusts_wallets_and_points_issu",
    },
    {
        value: "admin",
        label: "admin",
        description: "everything_including_assigning_roles_and_changin",
    },
];

export default function AdminUsers() {
    const t = useT();
    const [users, setUsers] = useState<User[]>([]);
    const [query, setQuery] = useState("");
    const [busy, setBusy] = useState<string | null>(null);
    const [selected, setSelected] = useState<User | null>(null);
    const [state, setState] = useState({ loading: true, error: null as string | null });

    const load = () =>
        adminApi
            .users({ limit: 100 })
            .then((result) => {
                setUsers(Array.isArray(result) ? result : (result.items ?? []));
                setState({ loading: false, error: null });
            })
            .catch((error: unknown) => setState({ loading: false, error: getErrorMessage(error) }));

    useEffect(() => {
        void load();
    }, []);

    const changeRole = async (user: User, role: UserRole) => {
        setBusy(user._id);
        try {
            await adminApi.setUserRole(user._id, role);
            await load();
        } catch (error) {
            setState((current) => ({ ...current, error: getErrorMessage(error) }));
        } finally {
            setBusy(null);
        }
    };

    /** The API has no search endpoint for users — filtering stays on the page. */
    const visible = useMemo(() => {
        const term = query.trim().toLowerCase();
        if (!term) return users;
        return users.filter(
            (user) =>
                user.userName?.toLowerCase().includes(term) || user.email?.toLowerCase().includes(term)
        );
    }, [users, query]);

    const metrics = useMemo(
        () => [
            { label: t("total"), value: users.length },
            { label: t("online"), value: users.filter((user) => user.status === "online").length },
            { label: t("staff"), value: users.filter((user) => user.role !== "user").length },
            { label: t("unconfirmed"), value: users.filter((user) => !user.isConfirmed).length },
        ],
        [users]
    );

    return (
        <div>
            <div className="flex flex-wrap justify-between items-end gap-4 mb-stack-lg">
                <h3 className="font-display-md text-display-md text-primary">{t("customers")}</h3>
                <input
                    className={`${adminInputClass} md:w-72`}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("search_name_or_e_mail")}
                    value={query}
                />
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-gutter mb-stack-lg">
                {metrics.map((metric) => (
                    <div className="border border-outline-variant p-6 bg-surface-container-lowest" key={metric.label}>
                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-3">
                            {metric.label}
                        </p>
                        <p className="font-display-md text-display-md text-primary">{metric.value}</p>
                    </div>
                ))}
            </div>

            {state.error && (
                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container mb-stack-md">
                    {state.error}
                </p>
            )}

            {state.loading ? (
                <Loading label={t("loading_users")} />
            ) : state.error && users.length === 0 ? (
                <ErrorState message={state.error} />
            ) : (
                <div className="border border-outline-variant overflow-x-auto bg-surface-container-lowest">
                    <table className="w-full text-start border-collapse min-w-[900px]">
                        <thead>
                            <tr className="bg-surface-container-low border-b border-outline-variant">
                                {["Customer", "E-mail", "Joined", "Wallet", "Points", "Role"].map(
                                    (heading) => (
                                        <th
                                            className="px-6 py-4 font-label-micro text-label-micro uppercase tracking-widest text-secondary font-normal"
                                            key={heading}
                                        >
                                            {heading}
                                        </th>
                                    )
                                )}
                            </tr>
                        </thead>
                        <tbody className="font-body-main">
                            {visible.map((user) => (
                                <tr
                                    className="border-b border-outline-variant last:border-0 hover:bg-surface-container-low transition-colors"
                                    key={user._id}
                                >
                                    <td className="px-6 py-4">
                                        <button
                                            className="flex items-center gap-3 text-start"
                                            onClick={() => setSelected(user)}
                                            type="button"
                                        >
                                            <span className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center overflow-hidden shrink-0">
                                                {user.profileImage?.url ? (
                                                    <img
                                                        alt={user.userName}
                                                        className="w-full h-full object-cover"
                                                        src={user.profileImage.url}
                                                    />
                                                ) : (
                                                    <span className="font-label-micro text-label-micro text-secondary">
                                                        {(user.userName ?? user.email)
                                                            .slice(0, 2)
                                                            .toUpperCase()}
                                                    </span>
                                                )}
                                            </span>
                                            <span>
                                                <span className="font-medium text-primary block hover:underline">
                                                    {user.userName}
                                                </span>
                                                {!user.isConfirmed && (
                                                    <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                                        
                                                        {t("unconfirmed")}
                                                    </span>
                                                )}
                                            </span>
                                        </button>
                                    </td>
                                    <td className="px-6 py-4 text-secondary">{user.email}</td>
                                    <td className="px-6 py-4 text-secondary">
                                        {formatDate(user.createdAt)}
                                    </td>
                                    <td className="px-6 py-4 text-primary">
                                        {formatPrice(user.walletBalance ?? 0)}
                                    </td>
                                    <td className="px-6 py-4 text-primary">
                                        {(user.loyaltyPoints ?? 0).toLocaleString()}
                                    </td>
                                    <td className="px-6 py-4">
                                        <select
                                            className="h-9 px-2 border border-outline-variant bg-transparent font-body-main text-[13px] focus:outline-none focus:border-primary disabled:opacity-40"
                                            disabled={busy === user._id}
                                            onChange={(event) =>
                                                changeRole(user, event.target.value as UserRole)
                                            }
                                            value={user.role}
                                        >
                                            {ROLES.map((role) => (
                                                <option key={role.value} value={role.value}>
                                                    {t(role.label)}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {selected && (
                <SlideOver
                    onClose={() => setSelected(null)}
                    subtitle={selected.email}
                    title={selected.userName}
                    width="lg"
                >
                    <div className="grid grid-cols-2 gap-4">
                        <div className="border border-outline-variant p-4">
                            <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                                
                                {t("wallet")}
                            </p>
                            <p className="font-display-md text-[24px] text-primary">
                                {formatPrice(selected.walletBalance ?? 0)}
                            </p>
                        </div>
                        <div className="border border-outline-variant p-4">
                            <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-2">
                                
                                {t("points")}
                            </p>
                            <p className="font-display-md text-[24px] text-primary">
                                {(selected.loyaltyPoints ?? 0).toLocaleString()}
                            </p>
                        </div>
                    </div>

                    <div>
                        <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                            
                            {t("access_role")}
                        </p>
                        <div className="space-y-3">
                            {ROLES.map((role) => {
                                const active = selected.role === role.value;
                                return (
                                    <button
                                        className={`w-full text-start p-4 border transition-colors ${
                                            active
                                                ? "border-primary bg-surface-container-low"
                                                : "border-outline-variant hover:bg-surface-container-low"
                                        }`}
                                        disabled={busy === selected._id}
                                        key={role.value}
                                        onClick={async () => {
                                            await changeRole(selected, role.value);
                                            setSelected({ ...selected, role: role.value });
                                        }}
                                        type="button"
                                    >
                                        <span className="flex items-center justify-between gap-3 mb-1">
                                            <span className="font-button-text text-button-text uppercase tracking-widest text-primary">
                                                {t(role.label)}
                                            </span>
                                            {active && (
                                                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                                                    
                                                    {t("current")}
                                                </span>
                                            )}
                                        </span>
                                        <span className="font-body-main text-[13px] text-secondary leading-relaxed">
                                            {t(role.description)}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <p className="font-label-micro text-label-micro text-secondary leading-relaxed">
                        
                        {t("role_changes_are_written_to_the_audit_log_with_t")}
                    </p>
                </SlideOver>
            )}
        </div>
    );
}
