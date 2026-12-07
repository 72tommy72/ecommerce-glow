import type { PageMeta } from "./models";

/** Shape shared by every "fetch a list" screen. */
export interface ListState<T, M = PageMeta> {
    items: T[];
    meta?: M | null;
    loading: boolean;
    error: string | null;
}

export interface AsyncState {
    loading: boolean;
    error: string | null;
}
