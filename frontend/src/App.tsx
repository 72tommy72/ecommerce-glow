import type { ReactElement } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LocaleProvider } from "./context/LocaleContext";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import Layout from "./components/Layout";
import AccountLayout from "./components/AccountLayout";
import AdminLayout from "./components/admin/AdminLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import AdminRoute from "./components/AdminRoute";

import Home from "./pages/Home";
import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderConfirmed from "./pages/OrderConfirmed";
import Orders from "./pages/Orders";
import OrderDetails from "./pages/OrderDetails";
import Wishlist from "./pages/Wishlist";
import EmailConfirmed from "./pages/EmailConfirmed";
import NotFound from "./pages/NotFound";
import About from "./pages/static/About";
import Contact from "./pages/static/Contact";
import LegalPage from "./pages/static/LegalPage";
import Journal from "./pages/journal/Journal";
import JournalPost from "./pages/journal/JournalPost";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import OAuthCallback from "./pages/auth/OAuthCallback";
import ResendActivation from "./pages/auth/ResendActivation";

import Profile from "./pages/account/Profile";
import Security from "./pages/account/Security";
import Returns from "./pages/account/Returns";
import ReturnDetail from "./pages/account/ReturnDetail";
import RequestReturn from "./pages/account/RequestReturn";
import Wallet from "./pages/account/Wallet";
import Loyalty from "./pages/account/Loyalty";
import Notifications from "./pages/account/Notifications";
import SearchResults from "./pages/SearchResults";

import Dashboard from "./pages/admin/Dashboard";
import AdminCatalog from "./pages/admin/AdminCatalog";
import AdminCoupons from "./pages/admin/AdminCoupons";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminReviews from "./pages/admin/AdminReviews";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminProductForm from "./pages/admin/AdminProductForm";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminOrderDetail from "./pages/admin/AdminOrderDetail";
import AdminJournal from "./pages/admin/AdminJournal";
import AdminReturns from "./pages/admin/AdminReturns";
import AdminReturnDetail from "./pages/admin/AdminReturnDetail";
import AdminShipping from "./pages/admin/AdminShipping";
import AdminTax from "./pages/admin/AdminTax";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminGiftCards from "./pages/admin/AdminGiftCards";
import AdminReports from "./pages/admin/AdminReports";
import AdminAudit from "./pages/admin/AdminAudit";
import AdminNotifications from "./pages/admin/AdminNotifications";

const protect = (element: ReactElement) => <ProtectedRoute>{element}</ProtectedRoute>;

export default function App() {
    return (
        <ErrorBoundary>
            <BrowserRouter>
                <LocaleProvider>
                    <AuthProvider>
                        <CartProvider>
                    <Routes>
                        {/* Storefront */}
                        <Route element={<Layout />} path="/">
                            <Route element={<Home />} index />
                            <Route element={<Products />} path="products" />
                            <Route element={<ProductDetail />} path="product/:productId" />
                            <Route element={<SearchResults />} path="search" />
                            <Route element={<EmailConfirmed />} path="auth/confirmed" />

                            {/* Editorial and static pages */}
                            <Route element={<Journal />} path="journal" />
                            <Route element={<JournalPost />} path="journal/:slug" />
                            <Route element={<About />} path="about" />
                            <Route element={<Contact />} path="contact" />
                            <Route element={<LegalPage />} path="terms" />
                            <Route element={<LegalPage />} path="privacy" />
                            <Route element={<LegalPage />} path="shipping" />
                            <Route element={<NotFound />} path="404" />

                            <Route element={protect(<Cart />)} path="cart" />
                            <Route element={protect(<Checkout />)} path="checkout" />
                            <Route element={protect(<OrderConfirmed />)} path="order-confirmed" />
                            <Route element={protect(<OrderDetails />)} path="orders/:orderId" />
                            <Route element={protect(<RequestReturn />)} path="account/returns/new/:orderId" />

                            {/* Account area — shared vertical navigation */}
                            <Route element={protect(<AccountLayout />)}>
                                <Route element={<Navigate replace to="/account/profile" />} path="account" />
                                <Route element={<Profile />} path="account/profile" />
                                <Route element={<Security />} path="account/security" />
                                <Route element={<Orders />} path="orders" />
                                <Route element={<Returns />} path="account/returns" />
                                <Route element={<ReturnDetail />} path="account/returns/:returnId" />
                                <Route element={<Wallet />} path="account/wallet" />
                                <Route element={<Loyalty />} path="account/loyalty" />
                                <Route element={<Notifications />} path="account/notifications" />
                                <Route element={<Wishlist />} path="wishlist" />
                            </Route>

                            {/* Stripe redirects */}
                            <Route element={<Navigate replace to="/order-confirmed" />} path="order/success" />
                            <Route element={<Navigate replace to="/cart" />} path="order/cancel" />

                            <Route element={<NotFound />} path="*" />
                        </Route>

                        {/* Admin console */}
                        <Route
                            element={
                                <AdminRoute>
                                    <AdminLayout />
                                </AdminRoute>
                            }
                            path="/admin"
                        >
                            <Route element={<Dashboard />} index />
                            <Route element={<AdminProducts />} path="products" />
                            <Route element={<AdminProductForm />} path="products/new" />
                            <Route element={<AdminProductForm />} path="products/:productId" />
                            <Route element={<AdminOrders />} path="orders" />
                            <Route element={<AdminOrderDetail />} path="orders/:orderId" />
                            <Route element={<AdminJournal />} path="journal" />
                            <Route element={<AdminCatalog />} path="catalog" />
                            <Route element={<AdminCoupons />} path="coupons" />
                            <Route element={<AdminUsers />} path="users" />
                            <Route element={<AdminReviews />} path="reviews" />
                            <Route element={<AdminReturns />} path="returns" />
                            <Route element={<AdminReturnDetail />} path="returns/:returnId" />
                            <Route element={<AdminShipping />} path="shipping" />
                            <Route element={<AdminTax />} path="tax" />
                            <Route element={<AdminGiftCards />} path="giftcards" />
                            <Route element={<AdminReports />} path="reports" />
                            <Route element={<AdminAudit />} path="audit" />
                            <Route element={<AdminNotifications />} path="notifications" />
                            <Route element={<AdminSettings />} path="settings" />
                        </Route>

                        {/* Auth */}
                        <Route element={<Login />} path="/login" />
                        <Route element={<Register />} path="/register" />
                        <Route element={<ForgotPassword />} path="/forgot-password" />
                        <Route element={<ResetPassword />} path="/reset-password" />
                        <Route element={<ResendActivation />} path="/resend-activation" />
                        <Route element={<OAuthCallback />} path="/auth/callback" />
                    </Routes>
                        </CartProvider>
                    </AuthProvider>
                </LocaleProvider>
            </BrowserRouter>
        </ErrorBoundary>
    );
}
