import { Outlet } from "react-router-dom";
import TopNav from "./TopNav";
import Footer from "./Footer";

/**
 * Storefront shell. Pages control their own top padding because the
 * exported screens use different offsets under the fixed nav.
 */
export default function Layout() {
    return (
        <div className="min-h-screen flex flex-col font-body-main text-body-main selection:bg-primary selection:text-on-primary">
            <TopNav />
            <main className="flex-1">
                <Outlet />
            </main>
            <Footer />
        </div>
    );
}
