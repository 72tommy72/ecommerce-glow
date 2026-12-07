import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import api from "../lib/api";
import { useAuth } from "./AuthContext";
import type { Cart } from "../types/models";

interface CartContextValue {
    cart: Cart;
    count: number;
    loading: boolean;
    refresh: () => Promise<Cart>;
    addItem: (productId: string, quantity?: number) => Promise<Cart>;
    removeItem: (productId: string) => Promise<Cart>;
}

const EMPTY_CART: Cart = { products: [], subTotal: 0 };

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
    const { isAuthenticated } = useAuth();
    const [cart, setCart] = useState<Cart>(EMPTY_CART);
    const [loading, setLoading] = useState(false);

    const refresh = useCallback(async (): Promise<Cart> => {
        if (!isAuthenticated) {
            setCart(EMPTY_CART);
            return EMPTY_CART;
        }

        setLoading(true);
        try {
            const data = await api.cart();
            const next = data ?? EMPTY_CART;
            setCart(next);
            return next;
        } catch {
            setCart(EMPTY_CART);
            return EMPTY_CART;
        } finally {
            setLoading(false);
        }
    }, [isAuthenticated]);

    useEffect(() => {
        void refresh();
    }, [refresh]);

    const addItem = useCallback(
        async (productId: string, quantity = 1) => {
            await api.addToCart({ productId, quantity });
            return refresh();
        },
        [refresh]
    );

    const removeItem = useCallback(
        async (productId: string) => {
            await api.removeFromCart(productId);
            return refresh();
        },
        [refresh]
    );

    const count = useMemo(
        () => (cart.products ?? []).reduce((total, item) => total + (item.quantity ?? 0), 0),
        [cart]
    );

    const value = useMemo<CartContextValue>(
        () => ({ cart, count, loading, refresh, addItem, removeItem }),
        [cart, count, loading, refresh, addItem, removeItem]
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = (): CartContextValue => {
    const context = useContext(CartContext);
    if (!context) throw new Error("useCart must be used inside <CartProvider>");
    return context;
};
