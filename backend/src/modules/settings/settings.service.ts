import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { settingsRepository } from "./settings.repository.js";
import type { SettingDocument } from "./settings.model.js";

/**
 * Defaults ship with the code so a fresh install works before anyone opens the
 * admin. A stored row overrides its default; nothing else does.
 */
export const SETTING_DEFAULTS = {
    "store.name": { value: "STUDIO", type: "string", group: "store", description: "Shop name on invoices and emails" },
    "store.currency": { value: "EGP", type: "string", group: "store", description: "ISO-4217 code" },
    "store.supportEmail": { value: "", type: "string", group: "store", description: "Shown on invoices and the contact page" },

    "orders.returnWindowDays": { value: 14, type: "number", group: "orders", description: "Days after delivery a return may be opened" },
    "orders.cancelWindowHours": { value: 24, type: "number", group: "orders", description: "Hours a customer may cancel before shipment" },

    "shipping.freeThresholdCents": { value: 0, type: "number", group: "shipping", description: "Order subtotal above which shipping is free. 0 disables it" },
    "shipping.defaultRateCents": { value: 0, type: "number", group: "shipping", description: "Fallback when no zone matches" },

    "tax.enabled": { value: false, type: "boolean", group: "tax", description: "Charge tax at checkout" },
    "tax.pricesIncludeTax": { value: false, type: "boolean", group: "tax", description: "Whether listed prices already contain tax" },

    "inventory.reservationMinutes": { value: 15, type: "number", group: "inventory", description: "How long a checkout holds stock" },
    "inventory.lowStockThreshold": { value: 5, type: "number", group: "inventory", description: "Units at which a low-stock alert fires" },

    "loyalty.enabled": { value: false, type: "boolean", group: "loyalty", description: "Award points on delivered orders" },
    "loyalty.pointsPerCurrencyUnit": { value: 1, type: "number", group: "loyalty", description: "Points per whole unit spent" },
    "loyalty.pointValueCents": { value: 1, type: "number", group: "loyalty", description: "Redemption value of one point" },
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

/**
 * In-process cache.
 *
 * With no Redis in this stack, the cache is per instance — which is correct for
 * a single process and wrong the moment there are several, because one
 * instance will serve a stale value for up to the TTL. Documented rather than
 * hidden; moving this to Redis is a one-file change.
 */
let cache: Map<string, unknown> | null = null;
let cachedAt = 0;
const TTL_MS = 60_000;

const loadCache = async (): Promise<Map<string, unknown>> => {
    if (cache && Date.now() - cachedAt < TTL_MS) return cache;

    const stored = await settingsRepository.findAllSorted();
    const next = new Map<string, unknown>();

    Object.entries(SETTING_DEFAULTS).forEach(([key, definition]) => next.set(key, definition.value));
    stored.forEach((setting) => next.set(setting.key, setting.value));

    cache = next;
    cachedAt = Date.now();
    return next;
};

const invalidate = (): void => {
    cache = null;
};

/** Typed read with the compiled-in default as the floor. */
const get = async <T>(key: SettingKey): Promise<T> => {
    const values = await loadCache();
    return values.get(key) as T;
};

const getMany = async (keys: SettingKey[]): Promise<Record<string, unknown>> => {
    const values = await loadCache();
    return Object.fromEntries(keys.map((key) => [key, values.get(key)]));
};

const list = async (group?: string) => {
    const stored = await settingsRepository.findAllSorted();
    const overrides = new Map(stored.map((setting) => [setting.key, setting] as const));

    return Object.entries(SETTING_DEFAULTS)
        .filter(([, definition]) => !group || definition.group === group)
        .map(([key, definition]) => {
            const override = overrides.get(key);
            return {
                key,
                value: override ? override.value : definition.value,
                type: definition.type,
                group: definition.group,
                description: definition.description,
                isDefault: !override,
                updatedAt: override?.updatedAt,
            };
        });
};

const coerce = (value: unknown, type: string): unknown => {
    if (type === "number") {
        const parsed = Number(value);
        if (Number.isNaN(parsed)) throw AppError.badRequest("value must be a number");
        return parsed;
    }
    if (type === "boolean") return value === true || value === "true";
    if (type === "string") return String(value);
    return value;
};

const set = async (key: string, value: unknown, userId?: ObjectIdLike): Promise<SettingDocument> => {
    const definition = SETTING_DEFAULTS[key as SettingKey];
    if (!definition) throw AppError.badRequest(`unknown setting: ${key}`);

    const setting = await settingsRepository.upsert(key, {
        key,
        value: coerce(value, definition.type),
        type: definition.type,
        group: definition.group,
        description: definition.description,
        updatedBy: userId,
    });

    invalidate();
    return setting as SettingDocument;
};

const reset = async (key: string): Promise<void> => {
    if (!SETTING_DEFAULTS[key as SettingKey]) throw AppError.badRequest(`unknown setting: ${key}`);

    await settingsRepository.findOneAndDelete({ key });
    invalidate();
};

export const settingsService = { get, getMany, list, set, reset, invalidate };
