import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { formatPrice } from "../../lib/format";
import type { SalesPoint, SalesSummary } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

type Row = Record<string, unknown>;

const RANGES = [7, 30, 90];

/** Direction is carried by an arrow and a sign, never by red and green. */
const Change = ({ value }: { value: number }) => {
    if (!Number.isFinite(value) || value === 0) {
        return <span className="font-label-micro text-label-micro text-secondary">{t("no_change")}</span>;
    }

    return (
        <span className="font-label-micro text-label-micro text-secondary flex items-center gap-1">
            <Icon
                className="!text-[14px]"
                name={value > 0 ? "arrow_upward" : "arrow_downward"}
            />
            {value > 0 ? "+" : "−"}
            {Math.abs(value).toFixed(1)}%
        </span>
    );
};

/** A plain SVG polyline — no chart library, no fills, hairline gridlines. */
const RevenueChart = ({ series }: { series: SalesPoint[] }) => {
    if (series.length < 2) {
        return (
            <p className="font-body-main text-secondary py-stack-lg text-center">
                
                {t("not_enough_data_to_draw_a_trend_yet")}
            </p>
        );
    }

    const width = 960;
    const height = 260;
    const padding = 12;

    const values = series.map((point) => point.revenue);
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const span = max - min || 1;

    const points = series
        .map((point, index) => {
            const x = padding + (index / (series.length - 1)) * (width - padding * 2);
            const y = height - padding - ((point.revenue - min) / span) * (height - padding * 2);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");

    return (
        <div>
            <svg
                className="w-full h-[260px]"
                preserveAspectRatio="none"
                role="img"
                viewBox={`0 0 ${width} ${height}`}
            >
                <title>{t("revenue_over_the_selected_period")}</title>
                {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
                    <line
                        key={fraction}
                        stroke="var(--c-outline-variant)"
                        strokeWidth="1"
                        x1={padding}
                        x2={width - padding}
                        y1={padding + fraction * (height - padding * 2)}
                        y2={padding + fraction * (height - padding * 2)}
                    />
                ))}
                <polyline fill="none" points={points} stroke="var(--c-inverse-surface)" strokeWidth="1.5" />
            </svg>

            <div className="flex justify-between font-label-micro text-label-micro uppercase tracking-widest text-secondary mt-2">
                <span>{series[0]?.date}</span>
                <span>{series[series.length - 1]?.date}</span>
            </div>
        </div>
    );
};

const Table = ({
    title,
    columns,
    rows,
    render,
}: {
    title: string;
    columns: string[];
    rows: Row[];
    render: (row: Row) => Array<string | number>;
}) => (
    <section className="border border-outline-variant overflow-hidden bg-surface-container-lowest">
        <div className="px-6 py-4 bg-surface-container-low border-b border-outline-variant">
            <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                {title}
            </h4>
        </div>
        <table className="w-full text-start border-collapse">
            <thead>
                <tr className="border-b border-outline-variant">
                    {columns.map((column, index) => (
                        <th
                            className={`px-6 py-3 font-label-micro text-label-micro uppercase tracking-widest text-secondary font-normal ${
                                index > 0 ? "text-end" : ""
                            }`}
                            key={column}
                        >
                            {column}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody className="font-body-main">
                {rows.length === 0 ? (
                    <tr>
                        <td className="px-6 py-6 text-secondary" colSpan={columns.length}>
                            
                            {t("nothing_in_this_period")}
                        </td>
                    </tr>
                ) : (
                    rows.map((row, index) => (
                        <tr className="border-b border-outline-variant last:border-0" key={index}>
                            {render(row).map((cell, cellIndex) => (
                                <td
                                    className={`px-6 py-4 ${
                                        cellIndex === 0 ? "text-primary" : "text-secondary text-end"
                                    }`}
                                    key={cellIndex}
                                >
                                    {cell}
                                </td>
                            ))}
                        </tr>
                    ))
                )}
            </tbody>
        </table>
    </section>
);

export default function AdminReports() {
    const t = useT();
    const [days, setDays] = useState(30);
    const [summary, setSummary] = useState<SalesSummary | null>(null);
    const [series, setSeries] = useState<SalesPoint[]>([]);
    const [products, setProducts] = useState<Row[]>([]);
    const [customers, setCustomers] = useState<Row[]>([]);
    const [categories, setCategories] = useState<Row[]>([]);
    const [state, setState] = useState({ loading: true, error: null as string | null });

    useEffect(() => {
        setState({ loading: true, error: null });

        Promise.all([
            adminApi.salesReport(days),
            adminApi.topProducts(days),
            adminApi.topCustomers(days),
            adminApi.salesByCategory(days),
        ])
            .then(([sales, topProducts, topCustomers, byCategory]) => {
                setSummary(sales?.summary ?? null);
                setSeries(sales?.series ?? []);
                setProducts(topProducts);
                setCustomers(topCustomers);
                setCategories(byCategory);
                setState({ loading: false, error: null });
            })
            .catch((error: unknown) => setState({ loading: false, error: getErrorMessage(error) }));
    }, [days]);

    return (
        <div>
            <div className="flex flex-wrap justify-between items-end gap-4 mb-stack-lg">
                <h3 className="font-display-md text-display-md text-primary">{t("reports")}</h3>
                <div className="flex gap-2">
                    {RANGES.map((range) => (
                        <button
                            className={`px-4 py-2 font-button-text text-button-text uppercase tracking-widest transition-colors ${
                                range === days
                                    ? "bg-primary text-on-primary"
                                    : "border border-outline-variant text-primary hover:bg-surface-container"
                            }`}
                            key={range}
                            onClick={() => setDays(range)}
                            type="button"
                        >
                            {range}  {t("days")}
                        </button>
                    ))}
                </div>
            </div>

            {state.loading ? (
                <Loading label={t("building_report")} />
            ) : state.error ? (
                <ErrorState message={state.error} />
            ) : (
                <div className="space-y-section-v-rhythm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter">
                        {[
                            {
                                label: t("revenue"),
                                value: formatPrice(summary?.revenue ?? 0),
                                change: summary?.change?.revenue ?? 0,
                            },
                            {
                                label: t("orders"),
                                value: String(summary?.orders ?? 0),
                                change: summary?.change?.orders ?? 0,
                            },
                            {
                                label: t("new_customers"),
                                value: String(summary?.newCustomers ?? 0),
                                change: Number.NaN,
                            },
                            {
                                label: t("average_order_value"),
                                value: formatPrice(summary?.averageOrderValue ?? 0),
                                change: Number.NaN,
                            },
                        ].map((metric) => (
                            <div
                                className="border border-outline-variant p-6 bg-surface-container-lowest"
                                key={metric.label}
                            >
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-3">
                                    {metric.label}
                                </p>
                                <p className="font-display-md text-display-md text-primary mb-2">
                                    {metric.value}
                                </p>
                                {Number.isFinite(metric.change) && <Change value={metric.change} />}
                            </div>
                        ))}
                    </div>

                    <section className="border border-outline-variant p-6 bg-surface-container-lowest">
                        <h4 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-6">
                            
                            {t("revenue_trend")}
                        </h4>
                        <RevenueChart series={series} />
                    </section>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter">
                        <Table
                            columns={["Product", "Units", "Revenue"]}
                            render={(row) => [
                                String(row.name ?? row._id ?? "—"),
                                Number(row.units ?? row.quantity ?? 0),
                                formatPrice(Number(row.revenue ?? 0)),
                            ]}
                            rows={products}
                            title={t("best_selling_products")}
                        />
                        <Table
                            columns={["Customer", "Orders", "Total"]}
                            render={(row) => [
                                String(row.userName ?? row.name ?? row.email ?? "—"),
                                Number(row.orders ?? 0),
                                formatPrice(Number(row.total ?? row.revenue ?? 0)),
                            ]}
                            rows={customers}
                            title={t("highest_spending_customers")}
                        />
                    </div>

                    <Table
                        columns={["Category", "Revenue"]}
                        render={(row) => [
                            String(row.name ?? row._id ?? "—"),
                            formatPrice(Number(row.revenue ?? 0)),
                        ]}
                        rows={categories}
                        title={t("revenue_by_category")}
                    />
                </div>
            )}
        </div>
    );
}
