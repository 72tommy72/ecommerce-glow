import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { settingsService } from "../settings/settings.service.js";
import { shippingMethodRepository, shippingZoneRepository } from "./shipping.repository.js";
import type { ShippingMethodDocument, ShippingZoneDocument } from "./shipping.model.js";

export interface ShippingOption {
    methodId: string;
    name: string;
    description?: string;
    priceCents: number;
    isFree: boolean;
    minDeliveryDays: number;
    maxDeliveryDays: number;
}

const kilosFrom = (grams: number): number => Math.max(Math.ceil(grams / 1000), 1);

const priceFor = (
    method: ShippingMethodDocument,
    subtotalCents: number,
    weightGrams: number
): { priceCents: number; isFree: boolean } => {
    // A free-shipping threshold is a promotion, not a hard-coded condition, so
    // it lives on the method and on the global setting rather than in code.
    if (method.freeAboveCents > 0 && subtotalCents >= method.freeAboveCents) {
        return { priceCents: 0, isFree: true };
    }

    if (method.pricingType === "weight") {
        const extraKilos = Math.max(kilosFrom(weightGrams) - 1, 0);
        return {
            priceCents: method.priceCents + extraKilos * (method.perKiloCents ?? 0),
            isFree: false,
        };
    }

    return { priceCents: method.priceCents, isFree: false };
};

/**
 * The options a customer may choose from for one destination.
 *
 * Returns an empty list when nothing matches, which the caller must treat as
 * "we do not ship there" rather than "shipping is free".
 */
const quote = async ({
    country,
    subtotalCents,
    weightGrams = 0,
}: {
    country: string;
    subtotalCents: number;
    weightGrams?: number;
}): Promise<ShippingOption[]> => {
    const zones = await shippingZoneRepository.findForCountry(country);
    if (zones.length === 0) return [];

    // Prefer a zone that names the country over the "*" catch-all
    const specific = zones.find((zone) => zone.countries.includes(country.toUpperCase()));
    const zone = specific ?? zones[0]!;

    const methods = await shippingMethodRepository.findForZone(String(zone._id));

    const globalThreshold = await settingsService.get<number>("shipping.freeThresholdCents");

    return methods.map((method) => {
        const { priceCents, isFree } = priceFor(
            method as ShippingMethodDocument,
            subtotalCents,
            weightGrams
        );

        const freeGlobally = globalThreshold > 0 && subtotalCents >= globalThreshold;

        return {
            methodId: String(method._id),
            name: method.name,
            description: method.description,
            priceCents: freeGlobally ? 0 : priceCents,
            isFree: isFree || freeGlobally,
            minDeliveryDays: method.minDeliveryDays,
            maxDeliveryDays: method.maxDeliveryDays,
        };
    });
};

/** Re-prices a chosen method server-side; the client's figure is never trusted. */
const priceMethod = async ({
    methodId,
    country,
    subtotalCents,
    weightGrams = 0,
}: {
    methodId: ObjectIdLike;
    country: string;
    subtotalCents: number;
    weightGrams?: number;
}): Promise<ShippingOption> => {
    const options = await quote({ country, subtotalCents, weightGrams });
    const option = options.find((candidate) => candidate.methodId === String(methodId));

    if (!option) throw AppError.badRequest("that delivery option is not available for this address");

    return option;
};

const listZones = () => shippingZoneRepository.findAllSorted();

const createZone = (data: {
    name: string;
    countries: string[];
    regions?: string[];
}): Promise<ShippingZoneDocument> =>
    shippingZoneRepository.create({
        ...data,
        countries: data.countries.map((country) => country.toUpperCase()),
    }) as Promise<ShippingZoneDocument>;

const updateZone = async (
    zoneId: ObjectIdLike,
    data: Record<string, unknown>
): Promise<ShippingZoneDocument> => {
    const zone = await shippingZoneRepository.findByIdAndUpdate(zoneId, data);
    if (!zone) throw AppError.notFound("shipping zone not found");

    return zone as ShippingZoneDocument;
};

const deleteZone = async (zoneId: ObjectIdLike): Promise<void> => {
    const methods = await shippingMethodRepository.countDocuments({ zone: zoneId });
    if (methods > 0) throw AppError.conflict("remove the methods in this zone first");

    const removed = await shippingZoneRepository.findByIdAndDelete(zoneId);
    if (!removed) throw AppError.notFound("shipping zone not found");
};

const listMethods = () => shippingMethodRepository.findAllDetailed();

const createMethod = async (data: Record<string, unknown>): Promise<ShippingMethodDocument> => {
    const zone = await shippingZoneRepository.findById(data.zone as ObjectIdLike);
    if (!zone) throw AppError.notFound("shipping zone not found");

    return shippingMethodRepository.create(data) as Promise<ShippingMethodDocument>;
};

const updateMethod = async (
    methodId: ObjectIdLike,
    data: Record<string, unknown>
): Promise<ShippingMethodDocument> => {
    const method = await shippingMethodRepository.findByIdAndUpdate(methodId, data);
    if (!method) throw AppError.notFound("shipping method not found");

    return method as ShippingMethodDocument;
};

const deleteMethod = async (methodId: ObjectIdLike): Promise<void> => {
    const removed = await shippingMethodRepository.findByIdAndDelete(methodId);
    if (!removed) throw AppError.notFound("shipping method not found");
};

export const shippingService = {
    quote,
    priceMethod,
    listZones,
    createZone,
    updateZone,
    deleteZone,
    listMethods,
    createMethod,
    updateMethod,
    deleteMethod,
};
