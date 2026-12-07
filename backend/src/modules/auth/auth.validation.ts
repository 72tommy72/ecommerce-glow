import Joi from "joi";

/**
 * Shared e-mail rules.
 *
 * The allowlist used to be `["com", "net"]`, which rejected every other
 * top-level domain — including `.eg`, the country this shop sells in, and
 * every `.org`, `.edu.eg`, `.io` and `.co.uk` address. A customer with a
 * perfectly ordinary e-mail simply could not register.
 *
 * TLD validation is now off. Whether an address exists is settled by the
 * confirmation e-mail, which is the only check that actually proves anything;
 * a static list only ever goes stale.
 */
const EMAIL_RULES = {
    minDomainSegments: 2,
    tlds: { allow: false },
};

/**
 * Length is the requirement; composition is not.
 *
 * The previous rule was `/^[a-zA-Z0-9]{3,30}$/`, which did two harmful things:
 * it accepted a three-character password, and it *forbade* symbols, pushing
 * everyone toward the weakest thing the rule allowed. Composition rules
 * ("one uppercase, one symbol") reliably produce `Password1!`; a length floor
 * does not.
 */
/**
 * Display names, not handles.
 *
 * `alphanum()` rejected every name containing a space, an apostrophe or a
 * hyphen — and, since it is ASCII-only, every Arabic name. In a shop serving
 * Egypt that excluded most of the customer base by construction. This allows
 * letters in any script, digits, and the separators that appear in real names,
 * while still refusing control characters and markup.
 */
const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} '._-]*$/u;

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const emailField = Joi.string().email(EMAIL_RULES).required();
/** Used where a password is being *set*: registration and reset. */
const passwordField = Joi.string()
    .min(MIN_PASSWORD_LENGTH)
    .max(MAX_PASSWORD_LENGTH)
    .required()
    .messages({
        "string.min": `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    });

/**
 * Used where a password is being *checked*.
 *
 * Deliberately loose: enforcing the current policy at sign-in would lock out
 * every account created under an older one, and would tell an attacker what the
 * policy is before they have authenticated.
 */
const passwordAttemptField = Joi.string().max(MAX_PASSWORD_LENGTH).required();
const confirmPasswordField = Joi.string()
    .valid(Joi.ref("password"))
    .required()
    .messages({ "any.only": "Passwords must match" });

export const registerSchema = Joi.object({
    userName: Joi.string()
        .pattern(NAME_PATTERN)
        .min(3)
        .max(30)
        .required()
        .trim()
        .messages({
        "string.empty": "Username is required",
        "string.min": "Username must be at least 3 characters",
        "string.max": "Username cannot exceed 30 characters",
    }),
    password: passwordField,
    email: emailField,
    confirmPassword: confirmPasswordField,
}).required();

export const activateSchema = Joi.object({
    activationCode: Joi.string().required(),
}).required();

export const resendActivationSchema = Joi.object({
    email: Joi.string().email({ tlds: { allow: false } }).required().trim(),
}).required();

export const loginSchema = Joi.object({
    password: passwordAttemptField,
    email: emailField,
}).required();

export const forgetPasswordSchema = Joi.object({
    email: emailField,
}).required();

export const resetPasswordSchema = Joi.object({
    email: emailField,
    forgetCode: Joi.string().required(),
    password: passwordField,
    confirmPassword: confirmPasswordField,
}).required();
