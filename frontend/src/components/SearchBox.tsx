import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { formatPrice, productImage } from "../lib/format";
import type { Suggestions } from "../types/models";
import Icon from "./Icon";
import { useT } from "../context/LocaleContext";

const empty: Suggestions = { products: [], categories: [], brands: [] };

/**
 * Header search with a suggestion dropdown. The backend refuses terms shorter
 * than two characters, so nothing is requested below that.
 */
export default function SearchBox() {
    const t = useT();
    const navigate = useNavigate();
    const [keyword, setKeyword] = useState("");
    const [suggestions, setSuggestions] = useState<Suggestions>(empty);
    const [open, setOpen] = useState(false);
    const [highlighted, setHighlighted] = useState(-1);
    const boxRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const term = keyword.trim();
        if (term.length < 2) {
            setSuggestions(empty);
            return;
        }

        let cancelled = false;
        const timer = setTimeout(() => {
            api.suggest(term)
                .then((result) => {
                    if (!cancelled) {
                        setSuggestions(result ?? empty);
                        setHighlighted(-1);
                    }
                })
                .catch(() => {
                    if (!cancelled) setSuggestions(empty);
                });
        }, 200);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [keyword]);

    useEffect(() => {
        const onClickAway = (event: MouseEvent) => {
            if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener("mousedown", onClickAway);
        return () => document.removeEventListener("mousedown", onClickAway);
    }, []);

    const go = (path: string) => {
        setOpen(false);
        setKeyword("");
        navigate(path);
    };

    const seeAll = () => {
        const term = keyword.trim();
        if (term) go(`/search?keyword=${encodeURIComponent(term)}`);
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        const products = suggestions.products;

        if (event.key === "ArrowDown") {
            event.preventDefault();
            setHighlighted((current) => Math.min(current + 1, products.length - 1));
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setHighlighted((current) => Math.max(current - 1, -1));
        } else if (event.key === "Enter") {
            event.preventDefault();
            const chosen = products[highlighted];
            if (chosen) go(`/product/${chosen.slug ?? chosen._id}`);
            else seeAll();
        } else if (event.key === "Escape") {
            setOpen(false);
        }
    };

    const hasResults =
        suggestions.products.length + suggestions.categories.length + suggestions.brands.length > 0;

    return (
        <div className="relative hidden md:block" ref={boxRef}>
            <div className="flex items-center border border-outline-variant px-3 py-1">
                <Icon className="!text-[20px] text-secondary" name="search" />
                <input
                    autoComplete="off"
                    className="bg-transparent border-none focus:outline-none text-body-main w-40 ms-2 placeholder:text-outline"
                    onChange={(event) => {
                        setKeyword(event.target.value);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={onKeyDown}
                    placeholder={t("search")}
                    type="text"
                    value={keyword}
                />
            </div>

            {open && keyword.trim().length >= 2 && hasResults && (
                <div className="absolute top-full end-0 w-[600px] mt-2 bg-surface border border-outline-variant z-50 flex flex-col overflow-hidden">
                    <div className="flex">
                        <div className="w-2/3 p-4 border-e border-outline-variant">
                            <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-4">
                                
                                {t("products")}
                            </h3>
                            {suggestions.products.length === 0 ? (
                                <p className="font-body-main text-secondary text-sm">{t("no_products_matched")}</p>
                            ) : (
                                <ul className="flex flex-col gap-1">
                                    {suggestions.products.map((product, index) => (
                                        <li key={product._id}>
                                            <button
                                                className={`w-full flex items-center gap-3 p-2 text-start transition-colors ${
                                                    index === highlighted
                                                        ? "bg-surface-container"
                                                        : "hover:bg-surface-container-low"
                                                }`}
                                                onClick={() => go(`/product/${product.slug ?? product._id}`)}
                                                onMouseEnter={() => setHighlighted(index)}
                                                type="button"
                                            >
                                                <span className="w-12 h-12 bg-surface-container border border-outline-variant flex-shrink-0 overflow-hidden">
                                                    <img
                                                        alt=""
                                                        className="w-full h-full object-cover"
                                                        src={productImage(product)}
                                                    />
                                                </span>
                                                <span className="flex flex-col flex-1 min-w-0">
                                                    <span className="font-body-main text-body-main truncate text-primary">
                                                        {product.name}
                                                    </span>
                                                    <span className="text-secondary text-sm">
                                                        {formatPrice(product.price ?? 0)}
                                                    </span>
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <div className="w-1/3 p-4 flex flex-col gap-6">
                            {suggestions.categories.length > 0 && (
                                <div>
                                    <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-3">
                                        
                                        {t("categories")}
                                    </h3>
                                    <ul className="flex flex-col gap-2">
                                        {suggestions.categories.map((entry) => (
                                            <li key={entry._id}>
                                                <button
                                                    className="text-sm text-primary hover:text-secondary transition-colors text-start"
                                                    onClick={() => go(`/search?category=${entry._id}`)}
                                                    type="button"
                                                >
                                                    {entry.name}
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {suggestions.brands.length > 0 && (
                                <div>
                                    <h3 className="font-label-micro text-label-micro uppercase tracking-widest text-secondary mb-3">
                                        
                                        {t("brands")}
                                    </h3>
                                    <ul className="flex flex-col gap-2">
                                        {suggestions.brands.map((entry) => (
                                            <li key={entry._id}>
                                                <button
                                                    className="text-sm text-primary hover:text-secondary transition-colors text-start"
                                                    onClick={() => go(`/search?brand=${entry._id}`)}
                                                    type="button"
                                                >
                                                    {entry.name}
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>

                    <button
                        className="p-4 border-t border-outline-variant bg-surface-container-low font-button-text text-button-text text-primary hover:opacity-70 transition-opacity underline underline-offset-4"
                        onClick={seeAll}
                        type="button"
                    >
                        
                        {t("see_all_results_for")}{keyword.trim()}{t("sym_2")}
                    </button>
                </div>
            )}
        </div>
    );
}
