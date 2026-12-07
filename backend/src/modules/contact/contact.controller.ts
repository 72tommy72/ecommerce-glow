import { asyncHandler } from "../../shared/asyncHandler.js";
import { contactService } from "./contact.service.js";

export const submitContact = asyncHandler(async (req, res) => {
    await contactService.submit({
        name: req.body.name,
        email: req.body.email,
        subject: req.body.subject,
        message: req.body.message,
    });

    return res.status(200).json({ success: true, message: "Thanks — your message is on its way." });
});
