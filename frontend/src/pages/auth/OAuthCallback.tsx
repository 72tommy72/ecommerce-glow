import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { setToken } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { Loading } from "../../components/Feedback";
import { useT } from "../../context/LocaleContext";

/** Receives ?token= from the backend after a social sign-in. */
export default function OAuthCallback() {
    const t = useT();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { refresh } = useAuth();

    useEffect(() => {
        const token = searchParams.get("token");

        if (!token) {
            navigate("/login", { replace: true });
            return;
        }

        setToken(token);
        refresh().then(() => navigate("/", { replace: true }));
    }, [searchParams, navigate, refresh]);

    return <Loading label={t("signing_you_in")} />;
}
