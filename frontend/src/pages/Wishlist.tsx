import type { Product } from "../types/models";
import type { ListState } from "../types/ui";
import { getErrorMessage } from "../lib/errors";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";
import ProductCard from "../components/ProductCard";
import { EmptyState, ErrorState, Loading } from "../components/Feedback";
import { useT } from "../context/LocaleContext";

export default function Wishlist() {
    const t = useT();
    const [state, setState] = useState<ListState<Product>>({ items: [], loading: true, error: null });

    const load = () => {
        api.wishlist()
            .then((data) => setState({ items: data?.products ?? [], loading: false, error: null }))
            .catch((error: unknown) =>
                setState({ items: [], loading: false, error: getErrorMessage(error) })
            );
    };

    useEffect(load, []);

    const remove = async (productId: string) => {
        await api.removeFromWishlist(productId);
        load();
    };

    if (state.loading) return <Loading label={t("loading_saved_objects")} />;
    if (state.error) return <ErrorState message={state.error} />;

    if (state.items.length === 0) {
        return (
            <EmptyState
                action={
                    <Link
                        className="inline-block bg-primary text-on-primary px-stack-lg py-4 font-button-text text-button-text uppercase tracking-widest"
                        to="/products"
                    >
                        
                        {t("browse_the_collection")}
                    </Link>
                }
                description="Objects you save will be kept here."
                title={t("nothing_saved_yet")}
            />
        );
    }

    return (
        <div className="max-w-4xl">
            <h1 className="font-display-md text-display-md text-primary mb-stack-lg">{t("saved")}</h1>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-gutter gap-y-stack-lg">
                {state.items.map((product) => (
                    <div key={product._id}>
                        <ProductCard product={product} />
                        <button
                            className="mt-stack-md font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary"
                            onClick={() => remove(product._id)}
                            type="button"
                        >
                            
                            {t("remove")}
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
