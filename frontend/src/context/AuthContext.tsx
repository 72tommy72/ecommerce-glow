import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import api, { clearToken, getToken } from "../lib/api";
import type { Credentials } from "../lib/api";
import type { User } from "../types/models";

interface AuthContextValue {
    user: User | null;
    loading: boolean;
    isAuthenticated: boolean;
    login: (credentials: Credentials) => Promise<User | null>;
    logout: () => Promise<void>;
    refresh: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState<boolean>(Boolean(getToken()));

    const loadUser = useCallback(async (): Promise<User | null> => {
        if (!getToken()) {
            setUser(null);
            setLoading(false);
            return null;
        }

        try {
            const profile = await api.me();
            setUser(profile);
            return profile;
        } catch {
            clearToken();
            setUser(null);
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadUser();
    }, [loadUser]);

    const login = useCallback(
        async (credentials: Credentials) => {
            await api.login(credentials);
            return loadUser();
        },
        [loadUser]
    );

    const logout = useCallback(async () => {
        await api.logout();
        clearToken();
        setUser(null);
    }, []);

    const value = useMemo<AuthContextValue>(
        () => ({ user, loading, login, logout, refresh: loadUser, isAuthenticated: Boolean(user) }),
        [user, loading, login, logout, loadUser]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = (): AuthContextValue => {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
    return context;
};
