// docs/oauth.docs.js
const authHeader = [{ bearerAuth: [] }];

const socialLogin = (provider: string, label: string) => ({
    get: {
        tags: ['Auth'],
        summary: `Sign in with ${label}`,
        description:
            'Browser redirect flow — open this url directly, do not call it with fetch. ' +
            `On success the user lands on FRONTEND_URL/auth/callback?token=<jwt>. ` +
            `Returns 501 when ${label} credentials are not configured on the server.`,
        responses: {
            302: { description: `Redirect to ${label}` },
            501: { description: 'Provider not configured' },
        },
    },
});

export default {
    '/auth/google': socialLogin('google', 'Google'),
    '/auth/facebook': socialLogin('facebook', 'Facebook'),
    '/auth/twitter': socialLogin('twitter', 'X (Twitter)'),

    '/auth/logout': {
        post: {
            tags: ['Auth'],
            summary: 'Invalidate the current session token',
            security: authHeader,
            responses: { 200: { description: 'Logged out' }, 401: { description: 'Unauthorized' } },
        },
    },

    '/auth/logout-all': {
        post: {
            tags: ['Auth'],
            summary: 'Invalidate every active session of the user',
            security: authHeader,
            responses: { 200: { description: 'Logged out everywhere' } },
        },
    },

    '/order/webhook': {
        post: {
            tags: ['Order'],
            summary: 'Stripe payment webhook',
            description:
                'Called by Stripe, not by the client. The raw body is verified against ' +
                'the stripe-signature header using STRIPE_WEBHOOK_SECRET.',
            responses: {
                200: { description: 'Event received' },
                400: { description: 'Invalid signature' },
            },
        },
    },
};
