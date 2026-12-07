import { BaseRepository } from "../../shared/baseRepository.js";
import { Brand, type IBrand } from "./brand.model.js";

class BrandRepository extends BaseRepository<IBrand> {
    constructor() {
        super(Brand);
    }

    findByName(name: string) {
        return this.findOne({ name });
    }

    findAll() {
        return this.find({}, { sort: { createdAt: -1 } });
    }
}

export const brandRepository = new BrandRepository();
