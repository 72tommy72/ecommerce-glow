/**
 * Creates or promotes the first admin account.
 *
 * There is deliberately no HTTP endpoint that grants admin rights, so the
 * first one has to be made here. Promoting an existing account is not enough
 * on a fresh install: registering through the UI leaves the account
 * unconfirmed, and confirmation needs a working mail server, which a local
 * install usually does not have. This script therefore creates the account
 * outright when it does not exist, already confirmed.
 *
 * Usage:  npm run create-admin you@example.com
 *         npm run create-admin you@example.com "your password"
 */
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../src/config/database.js";
import { USER_ROLES } from "../src/shared/constants.js";
import { User } from "../src/modules/user/user.model.js";
import { hashPassword } from "../src/shared/services/password.service.js";

const [, , email, providedPassword] = process.argv;

if (!email || !email.includes("@")) {
    console.error("❌ Usage: npm run create-admin <email> [password]");
    process.exit(1);
}

/** Readable, and long enough to satisfy the registration rules. */
const generatePassword = (): string => {
    const words = ["harbour", "lantern", "meadow", "granite", "cobalt", "thistle"];
    const pick = () => words[Math.floor(Math.random() * words.length)];
    return `${pick()}-${pick()}-${Math.floor(1000 + Math.random() * 9000)}!A`;
};

try {
    await connectDB();

    const address = email.toLowerCase();
    const existing = await User.findOne({ email: address });

    if (existing) {
        existing.role = USER_ROLES.ADMIN;
        existing.isConfirmed = true;
        await existing.save();

        console.log(`✅ ${existing.email} is now an admin`);
        console.log("   the account already existed, so its password is unchanged");
    } else {
        const password = providedPassword || generatePassword();

        const created = await User.create({
            userName: address.split("@")[0].slice(0, 30),
            email: address,
            password: hashPassword(password),
            role: USER_ROLES.ADMIN,
            isConfirmed: true,
        });

        console.log(`✅ Created admin account ${created.email}`);
        console.log("");
        console.log("   ┌──────────────────────────────────────────────");
        console.log(`   │ email:    ${created.email}`);
        console.log(`   │ password: ${password}`);
        console.log("   └──────────────────────────────────────────────");
        console.log("");
        if (!providedPassword) {
            console.log("   Shown once. Change it from the account page, or pass your own");
            console.log("   as the second argument next time.");
        }
    }

    const total = await User.countDocuments();
    console.log(`   database: ${mongoose.connection.name} · ${total} account(s)`);
} catch (error) {
    console.error("❌ Failed:", (error as Error).message);
    process.exit(1);
} finally {
    await disconnectDB();
}
