import { asyncHandler } from "../../shared/asyncHandler.js";
import { shippingService } from "./shipping.service.js";

/** Public: what a customer would pay to a destination, before checkout. */
export const quoteShipping = asyncHandler(async (req, res) => {
    const options = await shippingService.quote({
        country: req.query.country as string,
        subtotalCents: Number(req.query.subtotalCents),
        weightGrams: req.query.weightGrams ? Number(req.query.weightGrams) : 0,
    });

    return res.status(200).json({ success: true, data: options });
});

export const listZones = asyncHandler(async (req, res) => {
    const zones = await shippingService.listZones();

    return res.status(200).json({ success: true, data: zones });
});

export const createZone = asyncHandler(async (req, res) => {
    const zone = await shippingService.createZone(req.body);

    return res.status(201).json({ success: true, data: zone });
});

export const updateZone = asyncHandler(async (req, res) => {
    const zone = await shippingService.updateZone(req.params.zoneId, req.body);

    return res.status(200).json({ success: true, data: zone });
});

export const deleteZone = asyncHandler(async (req, res) => {
    await shippingService.deleteZone(req.params.zoneId);

    return res.status(200).json({ success: true, message: "shipping zone deleted" });
});

export const listMethods = asyncHandler(async (req, res) => {
    const methods = await shippingService.listMethods();

    return res.status(200).json({ success: true, data: methods });
});

export const createMethod = asyncHandler(async (req, res) => {
    const method = await shippingService.createMethod(req.body);

    return res.status(201).json({ success: true, data: method });
});

export const updateMethod = asyncHandler(async (req, res) => {
    const method = await shippingService.updateMethod(req.params.methodId, req.body);

    return res.status(200).json({ success: true, data: method });
});

export const deleteMethod = asyncHandler(async (req, res) => {
    await shippingService.deleteMethod(req.params.methodId);

    return res.status(200).json({ success: true, message: "shipping method deleted" });
});
