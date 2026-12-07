import { BaseRepository } from "../../shared/baseRepository.js";
import {
    ShippingMethod,
    ShippingZone,
    type IShippingMethod,
    type IShippingZone,
} from "./shipping.model.js";

class ShippingZoneRepository extends BaseRepository<IShippingZone> {
    constructor() {
        super(ShippingZone);
    }

    /**
     * A named country beats the catch-all, so both are fetched and the caller
     * prefers the specific one.
     */
    findForCountry(country: string) {
        return this.find({
            isActive: true,
            countries: { $in: [country.toUpperCase(), "*"] },
        });
    }

    findAllSorted() {
        return this.find({}, { sort: { name: 1 } });
    }
}

class ShippingMethodRepository extends BaseRepository<IShippingMethod> {
    constructor() {
        super(ShippingMethod);
    }

    findForZone(zoneId: string) {
        return this.find({ zone: zoneId, isActive: true }, { sort: { position: 1, priceCents: 1 } });
    }

    findAllDetailed() {
        return this.find(
            {},
            { sort: { position: 1 }, populate: [{ path: "zone", select: "name countries" }] }
        );
    }
}

export const shippingZoneRepository = new ShippingZoneRepository();
export const shippingMethodRepository = new ShippingMethodRepository();
