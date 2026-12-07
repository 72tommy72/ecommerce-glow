import type { Coupon, DashboardStats, Product, RevenuePoint } from "../../types/models";
import { getErrorMessage } from "../../lib/errors";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { adminApi } from "../../lib/api";
import { formatPrice, objectOf, productImage } from "../../lib/format";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import StatusPill from "../../components/StatusPill";
import { useT } from "../../context/LocaleContext";

const LOW_STOCK_THRESHOLD = 5;

/** Turns the daily revenue series into an SVG polyline path. */
const buildPath = (series: RevenuePoint[]): string => {
    if (!series || series.length < 2) return "";

    const max = Math.max(...series.map((point) => point.revenue), 1);
    return series
        .map((point, index) => {
            const x = (index / (series.length - 1)) * 100;
            const y = 100 - (point.revenue / max) * 90;
            return `${index === 0 ? "M" : "L"} ${x.toFixed(2)},${y.toFixed(2)}`;
        })
        .join(" ");
};

export default function Dashboard() {
    const t = useT();
    const [state, setState] = useState<{
        stats: DashboardStats | null;
        loading: boolean;
        error: string | null;
    }>({ stats: null, loading: true, error: null });
    const [lowStock, setLowStock] = useState<Product[]>([]);
    const [coupons, setCoupons] = useState<Coupon[]>([]);
    const [days, setDays] = useState(30);

    useEffect(() => {
        setState((current) => ({ ...current, loading: true }));

        adminApi
            .stats(days)
            .then((stats) => setState({ stats, loading: false, error: null }))
            .catch((error: unknown) =>
                setState({ stats: null, loading: false, error: getErrorMessage(error) })
            );
    }, [days]);

    useEffect(() => {
        api.products({ sort: "availableItems", limit: 4 })
            .then(({ items }) => setLowStock(items.filter((item) => item.availableItems <= LOW_STOCK_THRESHOLD)))
            .catch(() => setLowStock([]));

        adminApi.coupons().then(setCoupons).catch(() => setCoupons([]));
    }, []);

    if (state.loading) return <Loading label={t("loading_dashboard")} />;
    if (state.error) return <ErrorState message={state.error} />;

    const { totals, revenueSeries, recentOrders, ordersByStatus } = state.stats as DashboardStats;

    const cards = [
        { label: t("revenue"), value: formatPrice(totals.revenue) },
        { label: t("orders"), value: totals.orders.toLocaleString() },
        { label: t("products"), value: totals.products.toLocaleString() },
        { label: t("users"), value: totals.users.toLocaleString() },
    ];

    return (
        <>
            {/* Stats */}
            <section className="grid grid-cols-1 md:grid-cols-4 gap-gutter mb-gutter">
                {cards.map((card) => (
                    <div className="bg-surface-container-lowest border border-outline-variant p-6 flex flex-col gap-2" key={card.label}>
                        <span className="font-label-micro text-label-micro text-on-primary-container uppercase tracking-[0.1em]">
                            {card.label}
                        </span>
                        <span className="font-display-lg text-display-lg text-primary">{card.value}</span>
                    </div>
                ))}
            </section>

            <div className="grid grid-cols-12 gap-gutter items-start">
                {/* Revenue chart */}
                <div className="col-span-12 lg:col-span-8 bg-surface-container-lowest border border-outline-variant p-gutter">
                    <div className="flex justify-between items-center mb-stack-lg">
                        <div className="flex flex-col">
                            <h2 className="font-body-main font-bold text-primary">{t("revenue_trends")}</h2>
                            <span className="font-label-micro text-secondary">{t("daily_performance_tracking")}</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-primary" />
                                <span className="font-label-micro text-secondary">{t("net_revenue")}</span>
                            </div>
                            <select
                                className="text-label-micro border border-outline-variant bg-surface px-2 py-1 outline-none"
                                onChange={(event) => setDays(Number(event.target.value))}
                                value={days}
                            >
                                <option value={7}>{t("last_7_days")}</option>
                                <option value={30}>{t("last_30_days")}</option>
                                <option value={180}>{t("last_6_months")}</option>
                            </select>
                        </div>
                    </div>

                    <div className="relative w-full h-[320px] mt-8">
                        {revenueSeries.length > 1 ? (
                            <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 100">
                                {[20, 40, 60, 80].map((y) => (
                                    <line key={y} stroke="var(--c-outline-variant)" strokeWidth="0.2" x1="0" x2="100" y1={y} y2={y} />
                                ))}
                                <path d={buildPath(revenueSeries)} fill="none" stroke="var(--c-primary)" strokeWidth="0.5" />
                            </svg>
                        ) : (
                            <p className="text-secondary text-center pt-24">{t("not_enough_data_to_plot_a_trend_yet")}</p>
                        )}

                        {revenueSeries.length > 1 && (
                            <div className="absolute bottom-[-24px] start-0 w-full flex justify-between font-label-micro text-label-micro text-secondary">
                                <span>{revenueSeries[0].date}</span>
                                <span>{revenueSeries[revenueSeries.length - 1].date}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Recent orders */}
                <div className="col-span-12 lg:col-span-4 bg-surface-container-lowest border border-outline-variant flex flex-col">
                    <div className="p-6 border-b border-outline-variant flex justify-between items-center">
                        <h2 className="font-body-main font-bold text-primary">{t("recent_orders")}</h2>
                        <Link className="font-label-micro text-primary hover:underline" to="/admin/orders">
                            
                            {t("view_all")}
                        </Link>
                    </div>

                    <div className="flex flex-col">
                        {recentOrders.length === 0 && (
                            <p className="p-6 text-secondary font-label-micro uppercase tracking-widest">{t("no_orders_yet")}</p>
                        )}

                        {recentOrders.map((order) => (
                            <div
                                className="p-4 border-b border-outline-variant last:border-b-0 hover:bg-surface-container-low transition-colors flex items-center justify-between"
                                key={order._id}
                            >
                                <div className="flex flex-col gap-1">
                                    <span className="font-body-main font-bold text-primary">
                                        #{String(order._id).slice(-6).toUpperCase()}
                                    </span>
                                    <span className="font-label-micro text-secondary">
                                        {objectOf(order.user)?.userName ?? "—"}
                                    </span>
                                </div>
                                <div className="flex flex-col items-end gap-1">
                                    <span className="font-body-main font-bold text-primary">
                                        {formatPrice(order.finalPrice ?? order.price)}
                                    </span>
                                    <StatusPill status={order.status} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Bottom grid */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter mt-gutter pb-margin">
                <div className="bg-surface-container-lowest border border-outline-variant p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-body-main font-bold uppercase tracking-tight text-[13px]">{t("stock_alerts")}</h3>
                        <Icon className="text-error !text-[20px]" name="warning" />
                    </div>
                    <div className="space-y-4">
                        {lowStock.length === 0 && (
                            <p className="font-label-micro text-secondary uppercase tracking-widest">{t("stock_levels_healthy")}</p>
                        )}
                        {lowStock.map((product) => (
                            <Link className="flex items-center gap-4" key={product._id} to={`/admin/products/${product._id}`}>
                                <div className="w-12 h-12 border border-outline-variant overflow-hidden shrink-0">
                                    <img alt={product.name} className="w-full h-full object-cover" src={productImage(product)} />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-[13px] font-medium text-primary">{product.name}</span>
                                    <span className="font-label-micro text-error">
                                        {product.availableItems ? `${product.availableItems} units left` : "Out of stock"}
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>

                <div className="bg-surface-container-lowest border border-outline-variant p-6 flex flex-col">
                    <h3 className="font-body-main font-bold uppercase tracking-tight text-[13px] mb-4">{t("active_promotions")}</h3>
                    <div className="space-y-4">
                        {coupons.length === 0 && (
                            <p className="font-label-micro text-secondary uppercase tracking-widest">{t("no_coupons")}</p>
                        )}
                        {coupons.slice(0, 4).map((coupon) => {
                            const active = (coupon.expiredAt ?? 0) > Date.now();

                            return (
                                <div
                                    className={`flex flex-col gap-1 border-s-2 ps-4 ${active ? "border-primary" : "border-outline-variant"}`}
                                    key={coupon._id}
                                >
                                    <span className={`text-[13px] font-bold ${active ? "text-primary" : "text-secondary"}`}>
                                        {coupon.name}
                                    </span>
                                    <span className="font-label-micro text-secondary">
                                        {coupon.discount}{t("off_2")} {active ? "Active" : "Expired"}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="bg-surface-container-lowest border border-outline-variant p-6 flex flex-col">
                    <h3 className="font-body-main font-bold uppercase tracking-tight text-[13px] mb-4">{t("orders_by_status")}</h3>
                    <div className="space-y-4">
                        {Object.entries(ordersByStatus ?? {}).length === 0 && (
                            <p className="font-label-micro text-secondary uppercase tracking-widest">{t("no_data")}</p>
                        )}
                        {Object.entries(ordersByStatus ?? {}).map(([status, count]) => (
                            <div className="flex items-center justify-between text-label-micro" key={status}>
                                <span className="text-secondary uppercase">{status}</span>
                                <span className="text-primary font-bold">{count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </>
    );
}
