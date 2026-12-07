import { BaseRepository } from "../../shared/baseRepository.js";
import { AuditLog, type IAuditLog } from "./audit.model.js";

class AuditRepository extends BaseRepository<IAuditLog> {
    constructor() {
        super(AuditLog);
    }

    findPage({ filter = {}, skip, limit }: { filter?: Record<string, unknown>; skip: number; limit: number }) {
        return this.find(filter, {
            skip,
            limit,
            sort: { createdAt: -1 },
            populate: [{ path: "actorId", select: "userName email" }],
        });
    }
}

export const auditRepository = new AuditRepository();
