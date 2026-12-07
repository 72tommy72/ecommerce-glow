import { describe, expect, it } from "vitest";
import { USER_ROLES } from "../../src/shared/constants.js";
import { PERMISSIONS, permissionsFor, roleHas } from "../../src/shared/permissions.js";

describe("permission bundles", () => {
    it("gives admin everything", () => {
        const all = Object.values(PERMISSIONS);
        all.forEach((permission) => {
            expect(roleHas(USER_ROLES.ADMIN, permission)).toBe(true);
        });
    });

    it("gives a plain customer nothing", () => {
        expect(permissionsFor(USER_ROLES.USER).size).toBe(0);
    });

    /**
     * The separation that the whole model exists for: whoever writes product
     * copy must not also be able to refund to their own card.
     */
    it("keeps catalogue staff away from money", () => {
        expect(roleHas(USER_ROLES.CATALOGUE, PERMISSIONS.PRODUCT_UPDATE)).toBe(true);
        expect(roleHas(USER_ROLES.CATALOGUE, PERMISSIONS.PAYMENT_REFUND)).toBe(false);
        expect(roleHas(USER_ROLES.CATALOGUE, PERMISSIONS.ROLE_ASSIGN)).toBe(false);
        expect(roleHas(USER_ROLES.CATALOGUE, PERMISSIONS.WALLET_ADJUST)).toBe(false);
    });

    it("keeps support away from the catalogue", () => {
        expect(roleHas(USER_ROLES.SUPPORT, PERMISSIONS.ORDER_READ_ANY)).toBe(true);
        expect(roleHas(USER_ROLES.SUPPORT, PERMISSIONS.RETURN_DECIDE)).toBe(true);
        expect(roleHas(USER_ROLES.SUPPORT, PERMISSIONS.PRODUCT_UPDATE)).toBe(false);
        expect(roleHas(USER_ROLES.SUPPORT, PERMISSIONS.COUPON_WRITE)).toBe(false);
    });

    it("lets only finance and admin move money", () => {
        const refunders = Object.values(USER_ROLES).filter((role) =>
            roleHas(role, PERMISSIONS.PAYMENT_REFUND)
        );
        expect(refunders.sort()).toEqual([USER_ROLES.ADMIN, USER_ROLES.FINANCE].sort());
    });

    it("lets only admin assign roles", () => {
        const assigners = Object.values(USER_ROLES).filter((role) =>
            roleHas(role, PERMISSIONS.ROLE_ASSIGN)
        );
        expect(assigners).toEqual([USER_ROLES.ADMIN]);
    });

});
