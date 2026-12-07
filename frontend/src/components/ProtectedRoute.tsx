import { Navigate, useLocation } from "react-router-dom";
import type { ReactElement } from "react";
import { useAuth } from "../context/AuthContext";
import { useT } from "../context/LocaleContext";
import { Loading } from "./Feedback";

export default function ProtectedRoute({ children }: { children: ReactElement }) {
    const { isAuthenticated, loading } = useAuth();
    const location = useLocation();
    const t = useT();

    if (loading) return <Loading label={t("checking_session")} />;

    if (!isAuthenticated) {
        return <Navigate replace state={{ from: location.pathname }} to="/login" />;
    }

    return children;
}
