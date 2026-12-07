import type {
    FilterQuery,
    HydratedDocument,
    Model,
    PopulateOptions,
    ProjectionType,
    QueryOptions,
    SortOrder,
    UpdateQuery,
} from "mongoose";
import type { ObjectIdLike } from "./types.js";

export interface QueryHelperOptions {
    select?: ProjectionType<unknown>;
    populate?: string | PopulateOptions | (string | PopulateOptions)[];
    lean?: boolean;
    sort?: Record<string, SortOrder>;
    skip?: number;
    limit?: number;
}

/**
 * Generic data-access layer around a mongoose model.
 *
 * Every module repository extends this class, so services never touch
 * mongoose directly and the persistence layer stays replaceable.
 *
 * The second generic matters more than it looks. Holding a plain `Model<TDoc>`
 * widened every model that declares instance methods or virtuals — `User` lost
 * `toPublicObject`, `Product` lost `inStock` and `finalPrice` — so callers got
 * a document type that did not have the methods they were about to call.
 * Carrying the model's own type through preserves them.
 */
/*
 * The generics mirror mongoose's own `Model<TRawDocType, TQueryHelpers,
 * TInstanceMethods, TVirtuals>`, defaults included.
 *
 * An earlier attempt constrained a single model generic with
 * `Model<TDoc, any, any, any>`. That preserved nothing: `any` in the helper,
 * method and virtual positions makes mongoose resolve its hydrated document to
 * `{}`, so every callback parameter became implicitly `any` and every property
 * access failed. Naming the four positions is what lets inference work — the
 * document type that comes back carries the methods and virtuals the model
 * declares.
 */
/* eslint-disable @typescript-eslint/ban-types */
export class BaseRepository<
    TDoc,
    TQueryHelpers = {},
    TMethods = {},
    TVirtuals = {}
> {
    protected readonly model: Model<TDoc, TQueryHelpers, TMethods, TVirtuals>;

    constructor(model: Model<TDoc, TQueryHelpers, TMethods, TVirtuals>) {
        this.model = model;
    }

    /* eslint-disable @typescript-eslint/no-explicit-any */
    private applyOptions<TQuery extends { [key: string]: any }>(
        query: TQuery,
        options: QueryHelperOptions = {}
    ): TQuery {
        let result: any = query;
        if (options.select) result = result.select(options.select);
        if (options.populate) result = result.populate(options.populate);
        if (options.sort) result = result.sort(options.sort);
        if (typeof options.skip === "number") result = result.skip(options.skip);
        if (typeof options.limit === "number") result = result.limit(options.limit);
        if (options.lean) result = result.lean();
        return result as TQuery;
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */

    create(
        data: Partial<TDoc> | Record<string, unknown>
    ): Promise<HydratedDocument<TDoc, TMethods & TVirtuals>> {
        return this.model.create(data as TDoc) as unknown as Promise<
            HydratedDocument<TDoc, TMethods & TVirtuals>
        >;
    }

    findById(id: ObjectIdLike, options?: QueryHelperOptions) {
        return this.applyOptions(this.model.findById(id), options);
    }

    findOne(filter: FilterQuery<TDoc> = {}, options?: QueryHelperOptions) {
        return this.applyOptions(this.model.findOne(filter), options);
    }

    find(filter: FilterQuery<TDoc> = {}, options?: QueryHelperOptions) {
        return this.applyOptions(this.model.find(filter), options);
    }

    findByIdAndUpdate(
        id: ObjectIdLike,
        update: UpdateQuery<TDoc>,
        options: QueryOptions<TDoc> = { new: true }
    ) {
        return this.model.findByIdAndUpdate(id, update, options);
    }

    findOneAndUpdate(
        filter: FilterQuery<TDoc>,
        update: UpdateQuery<TDoc>,
        options: QueryOptions<TDoc> = { new: true }
    ) {
        return this.model.findOneAndUpdate(filter, update, options);
    }

    updateMany(filter: FilterQuery<TDoc>, update: UpdateQuery<TDoc>) {
        return this.model.updateMany(filter, update);
    }

    findByIdAndDelete(id: ObjectIdLike) {
        return this.model.findByIdAndDelete(id);
    }

    findOneAndDelete(filter: FilterQuery<TDoc>) {
        return this.model.findOneAndDelete(filter);
    }

    deleteById(id: ObjectIdLike) {
        return this.model.deleteOne({ _id: id } as FilterQuery<TDoc>);
    }

    deleteMany(filter: FilterQuery<TDoc>) {
        return this.model.deleteMany(filter);
    }

    countDocuments(filter: FilterQuery<TDoc> = {}): Promise<number> {
        return this.model.countDocuments(filter).exec();
    }

    exists(filter: FilterQuery<TDoc>) {
        return this.model.exists(filter);
    }
}
