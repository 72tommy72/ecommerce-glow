import { describe, expect, it } from "vitest";
import { registerSchema } from "../../src/modules/auth/auth.validation.js";

const valid = {
    password: "Str0ngPassw0rd!",
    confirmPassword: "Str0ngPassw0rd!",
};

const register = (overrides: Record<string, unknown>) =>
    registerSchema.validate({ ...valid, ...overrides });

describe("registration rules", () => {
    it("accepts a name with a space", () => {
        expect(register({ userName: "Ahmed Mohamed", email: "a@b.com" }).error).toBeUndefined();
    });

    /** The market this shop sells in writes its names in Arabic. */
    it("accepts an Arabic name", () => {
        expect(register({ userName: "محمد أحمد", email: "a@b.com" }).error).toBeUndefined();
    });

    it("accepts apostrophes and hyphens", () => {
        expect(register({ userName: "O'Brien-Smith", email: "a@b.com" }).error).toBeUndefined();
        expect(register({ userName: "Jean-Luc", email: "a@b.com" }).error).toBeUndefined();
    });

    it("still refuses markup", () => {
        expect(register({ userName: "<script>x", email: "a@b.com" }).error).toBeDefined();
        expect(register({ userName: "a\u0000b", email: "a@b.com" }).error).toBeDefined();
    });

    /**
     * Joi's `.trim()` converts by default, so surrounding whitespace is
     * normalised rather than rejected — which is what a customer who
     * copy-pasted their name would want.
     */
    it("trims surrounding whitespace instead of rejecting it", () => {
        const { error, value } = register({ userName: "  Ahmed Mohamed  ", email: "a@b.com" });
        expect(error).toBeUndefined();
        expect(value.userName).toBe("Ahmed Mohamed");
    });

    /** The old allowlist was ["com", "net"], which excluded the local TLD. */
    it("accepts an .eg address", () => {
        expect(register({ userName: "Ahmed", email: "ahmed@shop.eg" }).error).toBeUndefined();
    });

    it("accepts other real domains", () => {
        for (const email of ["a@b.io", "a@b.org", "a@b.co.uk", "a@university.edu.eg"]) {
            expect(register({ userName: "Ahmed", email }).error, email).toBeUndefined();
        }
    });

    it("still refuses a malformed address", () => {
        expect(register({ userName: "Ahmed", email: "not-an-email" }).error).toBeDefined();
    });

    it("refuses a password under eight characters", () => {
        const short = { password: "Sh0rt!", confirmPassword: "Sh0rt!" };
        expect(registerSchema.validate({ userName: "Ahmed", email: "a@b.com", ...short }).error)
            .toBeDefined();
    });

    it("accepts a long password containing symbols", () => {
        const strong = { password: "a-perfectly fine 🔒 passphrase", confirmPassword: "a-perfectly fine 🔒 passphrase" };
        expect(registerSchema.validate({ userName: "Ahmed", email: "a@b.com", ...strong }).error)
            .toBeUndefined();
    });
});
