import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { settingsService } from "../settings/settings.service.js";
import { taxClassRepository, taxRateRepository } from "./tax.repository.js";
import type { TaxClassDocument, TaxRateDocument } from "./tax.model.js";

export interface ResolvedTax {
    rate: number;
    name: string;
    amount: number;
}

/**
 * Resolves the rate for one line and returns the tax on it.
 *
 * The caller stores the resolved rate on the order line. Rates change; an
 * invoice must not.
 */
const resolveForLine = async ({
    taxClassId,
    country,
    region,
    amount,
}: {
    taxClassId?: ObjectIdLike;
    country: string;
    region?: string;
    amount: number;
}): Promise<ResolvedTax> => {
    const enabled = await settingsService.get<boolean>("tax.enabled");
    if (!enabled) return { rate: 0, name: "No tax", amount: 0 };

    const taxClass = taxClassId
        ? await taxClassRepository.findById(taxClassId)
        : await taxClassRepository.findDefault();

    if (!taxClass) return { rate: 0, name: "No tax", amount: 0 };

    const candidates = await taxRateRepository.findForDestination(
        String(taxClass._id),
        country,
        region
    );

    // findForDestination sorts specific before wildcard
    const match = candidates[0];
    if (!match) return { rate: 0, name: "No tax", amount: 0 };

    const pricesIncludeTax = await settingsService.get<boolean>("tax.pricesIncludeTax");

    // Tax-inclusive prices already contain the tax, so it is extracted rather
    // than added — charging on top would tax the tax.
    const taxAmount = pricesIncludeTax
        ? Math.round(amount - amount / (1 + match.rate / 100))
        : Math.round((amount * match.rate) / 100);

    return { rate: match.rate, name: match.name, amount: taxAmount };
};

const listClasses = () => taxClassRepository.find({}, { sort: { name: 1 } });

const createClass = async (data: {
    name: string;
    code: string;
    isDefault?: boolean;
}): Promise<TaxClassDocument> => {
    if (await taxClassRepository.findByCode(data.code)) {
        throw AppError.conflict("a tax class with this code already exists");
    }

    // Only one class may be the default, so promoting one demotes the rest.
    if (data.isDefault) {
        await taxClassRepository.updateMany({}, { isDefault: false });
    }

    return taxClassRepository.create(data) as Promise<TaxClassDocument>;
};

const deleteClass = async (taxClassId: ObjectIdLike): Promise<void> => {
    const rates = await taxRateRepository.countDocuments({ taxClass: taxClassId });
    if (rates > 0) throw AppError.conflict("remove the rates on this class first");

    const removed = await taxClassRepository.findByIdAndDelete(taxClassId);
    if (!removed) throw AppError.notFound("tax class not found");
};

const listRates = () => taxRateRepository.findAllDetailed();

const createRate = async (data: {
    taxClass: ObjectIdLike;
    country: string;
    region?: string;
    rate: number;
    name: string;
}): Promise<TaxRateDocument> => {
    const taxClass = await taxClassRepository.findById(data.taxClass);
    if (!taxClass) throw AppError.notFound("tax class not found");

    return taxRateRepository.create(data) as Promise<TaxRateDocument>;
};

const updateRate = async (
    rateId: ObjectIdLike,
    data: Partial<{ rate: number; name: string; isActive: boolean }>
): Promise<TaxRateDocument> => {
    const rate = await taxRateRepository.findByIdAndUpdate(rateId, data);
    if (!rate) throw AppError.notFound("tax rate not found");

    return rate as TaxRateDocument;
};

const deleteRate = async (rateId: ObjectIdLike): Promise<void> => {
    const removed = await taxRateRepository.findByIdAndDelete(rateId);
    if (!removed) throw AppError.notFound("tax rate not found");
};

export const taxService = {
    resolveForLine,
    listClasses,
    createClass,
    deleteClass,
    listRates,
    createRate,
    updateRate,
    deleteRate,
};
