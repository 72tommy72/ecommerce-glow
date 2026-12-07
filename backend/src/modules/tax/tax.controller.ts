import { asyncHandler } from "../../shared/asyncHandler.js";
import { auditService } from "../audit/audit.service.js";
import { taxService } from "./tax.service.js";

export const listTaxClasses = asyncHandler(async (req, res) => {
    const classes = await taxService.listClasses();

    return res.status(200).json({ success: true, data: classes });
});

export const createTaxClass = asyncHandler(async (req, res) => {
    const taxClass = await taxService.createClass(req.body);

    await auditService.record({
        action: "tax.class.created",
        resourceType: "taxClass",
        resourceId: String(taxClass._id),
        after: { name: taxClass.name, code: taxClass.code },
        req,
    });

    return res.status(201).json({ success: true, data: taxClass });
});

export const deleteTaxClass = asyncHandler(async (req, res) => {
    await taxService.deleteClass(req.params.taxClassId);

    return res.status(200).json({ success: true, message: "tax class deleted" });
});

export const listTaxRates = asyncHandler(async (req, res) => {
    const rates = await taxService.listRates();

    return res.status(200).json({ success: true, data: rates });
});

export const createTaxRate = asyncHandler(async (req, res) => {
    const rate = await taxService.createRate(req.body);

    // Rate changes move money, so every one of them is on the record.
    await auditService.record({
        action: "tax.rate.created",
        resourceType: "taxRate",
        resourceId: String(rate._id),
        after: { country: rate.country, rate: rate.rate },
        req,
    });

    return res.status(201).json({ success: true, data: rate });
});

export const updateTaxRate = asyncHandler(async (req, res) => {
    const rate = await taxService.updateRate(req.params.rateId, req.body);

    await auditService.record({
        action: "tax.rate.updated",
        resourceType: "taxRate",
        resourceId: req.params.rateId,
        after: { rate: rate.rate, isActive: rate.isActive },
        req,
    });

    return res.status(200).json({ success: true, data: rate });
});

export const deleteTaxRate = asyncHandler(async (req, res) => {
    await taxService.deleteRate(req.params.rateId);

    await auditService.record({
        action: "tax.rate.deleted",
        resourceType: "taxRate",
        resourceId: req.params.rateId,
        req,
    });

    return res.status(200).json({ success: true, message: "tax rate deleted" });
});
