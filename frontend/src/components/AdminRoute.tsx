import { Navigate, useLocation } from "react-router-dom";
import type { ReactElement } from "react";
import { useAuth } from "../context/AuthContext";
import { useT } from "../context/LocaleContext";
import { Loading } from "./Feedback";

export default function AdminRoute({ children }: { children: ReactElement }) {
    const { user, loading, isAuthenticated } = useAuth();
    const location = useLocation();
    const t = useT();

    if (loading) return <Loading label={t("checking_session")} />;

    if (!isAuthenticated) {
        return <Navigate replace state={{ from: location.pathname }} to="/login" />;
    }

    if (user?.role !== "admin") return <Navigate replace to="/" />;

    return children;
}
