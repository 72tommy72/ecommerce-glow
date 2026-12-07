import { BaseRepository } from "../../shared/baseRepository.js";
import { Setting, type ISetting } from "./settings.model.js";

class SettingsRepository extends BaseRepository<ISetting> {
    constructor() {
        super(Setting);
    }

    findByKey(key: string) {
        return this.findOne({ key });
    }

    findAllSorted() {
        return this.find({}, { sort: { group: 1, key: 1 } });
    }

    upsert(key: string, update: Record<string, unknown>) {
        return this.findOneAndUpdate({ key }, update, { new: true, upsert: true });
    }
}

export const settingsRepository = new SettingsRepository();
