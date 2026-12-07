import { BaseRepository } from "../../shared/baseRepository.js";
import { TaxClass, TaxRate, type ITaxClass, type ITaxRate } from "./tax.model.js";

class TaxClassRepository extends BaseRepository<ITaxClass> {
    constructor() {
        super(TaxClass);
    }

    findDefault() {
        return this.findOne({ isDefault: true });
    }

    findByCode(code: string) {
        return this.findOne({ code: code.toLowerCase() });
    }
}

class TaxRateRepository extends BaseRepository<ITaxRate> {
    constructor() {
        super(TaxRate);
    }

    /**
     * Most specific match wins: country + region, then country, then the
     * wildcard. Sorting by region presence puts the specific row first.
     */
    findForDestination(taxClass: string, country: string, region?: string) {
        return this.find(
            {
                taxClass,
                isActive: true,
                $or: [
                    { country: country.toUpperCase(), region: region ?? null },
                    { country: country.toUpperCase(), region: { $exists: false } },
                    { country: "*" },
                ],
            },
            { sort: { country: -1 } }
        );
    }

    findAllDetailed() {
        return this.find({}, { sort: { country: 1 }, populate: [{ path: "taxClass", select: "name code" }] });
    }
}

export const taxClassRepository = new TaxClassRepository();
export const taxRateRepository = new TaxRateRepository();
