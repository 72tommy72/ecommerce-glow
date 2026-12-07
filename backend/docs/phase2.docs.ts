// docs/phase2.docs.js
// Endpoints added while preparing the API for the React front-end.
export default {
    '/auth/me': {
        get: {
            tags: ['Auth'],
            summary: 'Current signed-in user',
            description: 'Used by the front-end to restore the session after a page refresh.',
            security: [{ bearerAuth: [] }],
            responses: {
                200: {
                    description: 'The user without any sensitive field',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean' },
                                    data: { type: 'object' },
                                },
                            },
                        },
                    },
                },
                401: { description: 'Unauthorized' },
            },
        },
    },

    '/cart': {
        get: {
            tags: ['Cart'],
            summary: 'Current user cart',
            description: 'Returns an empty cart instead of 404 when none exists yet.',
            security: [{ bearerAuth: [] }],
            responses: {
                200: { description: 'The cart with populated products' },
                401: { description: 'Unauthorized' },
            },
        },
    },

    '/order': {
        get: {
            tags: ['Order'],
            summary: 'Order history of the signed-in user',
            security: [{ bearerAuth: [] }],
            responses: {
                200: { description: 'Orders sorted from newest to oldest' },
                401: { description: 'Unauthorized' },
            },
        },
    },

    '/order/{orderId}': {
        get: {
            tags: ['Order'],
            summary: 'A single order (owner or admin)',
            security: [{ bearerAuth: [] }],
            parameters: [
                { name: 'orderId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
                200: { description: 'The order' },
                403: { description: 'Not allowed' },
                404: { description: 'Order not found' },
            },
        },
    },
};
