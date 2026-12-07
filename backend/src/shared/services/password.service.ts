import bcryptjs from "bcryptjs";
import { env } from "../../config/env.js";

export const hashPassword = (plainPassword: string): string =>
    bcryptjs.hashSync(plainPassword, env.security.saltRounds);

export const isPasswordMatch = (plainPassword: string, hashedPassword: string): boolean =>
    bcryptjs.compareSync(plainPassword, hashedPassword);
