// docs/wishlist.docs.js
const authHeader = [{ bearerAuth: [] }];

export default {
    '/wishlist': {
        get: {
            tags: ['Wishlist'],
            summary: 'Saved products of the signed-in user',
            description: 'Returns an empty list instead of 404 when nothing is saved yet.',
            security: authHeader,
            responses: { 200: { description: 'Wishlist with populated products' } },
        },
        post: {
            tags: ['Wishlist'],
            summary: 'Add a product (idempotent)',
            security: authHeader,
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['productId'],
                            properties: { productId: { type: 'string' } },
                        },
                    },
                },
            },
            responses: { 201: { description: 'Updated wishlist' }, 404: { description: 'Product not found' } },
        },
    },

    '/wishlist/{productId}': {
        delete: {
            tags: ['Wishlist'],
            summary: 'Remove a product from the wishlist',
            security: authHeader,
            parameters: [
                { name: 'productId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: { 200: { description: 'Updated wishlist' } },
        },
    },
};
