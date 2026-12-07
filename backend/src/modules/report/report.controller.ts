import { asyncHandler } from "../../shared/asyncHandler.js";
import { reportService } from "./report.service.js";

const daysFrom = (value: unknown): number => Math.min(Number(value) || 30, 365);

export const salesReport = asyncHandler(async (req, res) => {
    const days = daysFrom(req.query.days);

    const [summary, series] = await Promise.all([
        reportService.summary(days),
        reportService.salesOverTime(days),
    ]);

    return res.status(200).json({ success: true, data: { days, summary, series } });
});

export const productsReport = asyncHandler(async (req, res) => {
    const products = await reportService.topProducts(
        daysFrom(req.query.days),
        Number(req.query.limit) || 10
    );

    return res.status(200).json({ success: true, data: products });
});

export const customersReport = asyncHandler(async (req, res) => {
    const customers = await reportService.topCustomers(
        daysFrom(req.query.days),
        Number(req.query.limit) || 10
    );

    return res.status(200).json({ success: true, data: customers });
});

export const categoriesReport = asyncHandler(async (req, res) => {
    const categories = await reportService.salesByCategory(daysFrom(req.query.days));

    return res.status(200).json({ success: true, data: categories });
});

/** Public: what other buyers of this product also bought. */
export const alsoBought = asyncHandler(async (req, res) => {
    const products = await reportService.alsoBought(
        req.params.productId,
        Number(req.query.limit) || 6
    );

    return res.status(200).json({ success: true, data: products });
});
