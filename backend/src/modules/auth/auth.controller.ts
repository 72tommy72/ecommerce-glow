import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { authService } from "./auth.service.js";
import { env } from "../../config/env.js";

export const register = asyncHandler(async (req, res) => {
    const { userName, email, password } = req.body;
    const { confirmationResent, emailSent, user } = await authService.register({
        userName,
        email,
        password,
    });

    // The account exists either way; only the delivery of the link is in doubt.
    const message = emailSent
        ? confirmationResent
            ? "check your email"
            : "Sign up successful"
        : "Account created, but the confirmation email could not be sent. Ask for a new link shortly.";

    return res.status(confirmationResent ? 200 : 201).json({
        success: true,
        message,
        emailSent,
        ...(user ? { user } : {}),
    });
});

export const activatedAccount = asyncHandler(async (req, res) => {
    await authService.activateAccount(req.params.activationCode);

    // send the browser to the front-end when a redirect target is configured
    if (env.confirmEmailRedirectUrl) {
        return res.redirect(env.confirmEmailRedirectUrl);
    }

    return res.status(200).json({
        success: true,
        message: "activated account now you can login ",
    });
});

export const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const token = await authService.login({
        email,
        password,
        userAgent: req.headers["user-agent"],
    });

    /**
     * `token` is the field to read. `message` carried the JWT historically,
     * which is confusing everywhere else in the API — it is kept so the
     * deployed frontend keeps working, and should be treated as deprecated.
     */
    return res.status(200).json({
        success: true,
        token,
        data: { token },
        message: token,
    });
});

export const sendForgetPassword = asyncHandler(async (req, res) => {
    await authService.sendForgetPasswordCode(req.body.email);

    return res.status(200).json({ success: true, message: "reset password" });
});

export const resetPassword = asyncHandler(async (req, res) => {
    const { email, forgetCode, password } = req.body;
    await authService.resetPassword({ email, forgetCode, password });

    return res.json({ success: true, message: "Try To Login!" });
});

export const getProfile = asyncHandler(async (req, res) => {
    const user = await authService.getProfile(requireUser(req)._id);

    return res.status(200).json({ success: true, data: user });
});

export const logout = asyncHandler(async (req, res) => {
    await authService.logout({ token: req.token, userId: requireUser(req)._id });

    return res.status(200).json({ success: true, message: "logged out successfully" });
});

export const logoutFromAllDevices = asyncHandler(async (req, res) => {
    await authService.logoutFromAllDevices(requireUser(req)._id);

    return res.status(200).json({ success: true, message: "logged out from all devices" });
});

export const resendActivation = asyncHandler(async (req, res) => {
    await authService.resendActivation(req.body.email);

    // Deliberately identical whether or not the address is registered.
    return res.status(200).json({
        success: true,
        message: "If that address needs activating, a new link is on its way.",
    });
});
