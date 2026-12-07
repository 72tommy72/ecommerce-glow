// docs/review.docs.js
export default {
    '/product/{productId}/review': {
        get: {
            tags: ['Review'],
            summary: 'List the reviews of a product',
            parameters: [
                { name: 'productId', in: 'path', required: true, schema: { type: 'string' } },
                { name: 'page', in: 'query', schema: { type: 'integer', example: 1 } },
                { name: 'limit', in: 'query', schema: { type: 'integer', example: 10 } },
            ],
            responses: {
                200: {
                    description: 'Paginated list of reviews',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean' },
                                    data: { type: 'array', items: { type: 'object' } },
                                    meta: {
                                        type: 'object',
                                        properties: {
                                            page: { type: 'integer' },
                                            pageSize: { type: 'integer' },
                                            total: { type: 'integer' },
                                            totalPages: { type: 'integer' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                404: { description: 'Product not found' },
            },
        },

        post: {
            tags: ['Review'],
            summary: 'Add a review to a product',
            description: 'Requires authentication. One review per user per product.',
            security: [{ bearerAuth: [] }],
            parameters: [
                { name: 'productId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['rating'],
                            properties: {
                                rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
                                comment: { type: 'string', example: 'Great product!' },
                            },
                        },
                    },
                },
            },
            responses: {
                201: { description: 'Review created, product rating recalculated' },
                400: { description: 'Validation error' },
                401: { description: 'Unauthorized' },
                404: { description: 'Product not found' },
                409: { description: 'User already reviewed this product' },
            },
        },
    },

    '/product/{productId}/review/{reviewId}': {
        patch: {
            tags: ['Review'],
            summary: 'Update your own review',
            security: [{ bearerAuth: [] }],
            parameters: [
                { name: 'productId', in: 'path', required: true, schema: { type: 'string' } },
                { name: 'reviewId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            properties: {
                                rating: { type: 'integer', minimum: 1, maximum: 5 },
                                comment: { type: 'string' },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Review updated' },
                403: { description: 'Not the review owner' },
                404: { description: 'Review not found' },
            },
        },

        delete: {
            tags: ['Review'],
            summary: 'Delete a review (owner or admin)',
            security: [{ bearerAuth: [] }],
            parameters: [
                { name: 'productId', in: 'path', required: true, schema: { type: 'string' } },
                { name: 'reviewId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
                200: { description: 'Review deleted, product rating recalculated' },
                403: { description: 'Not allowed' },
                404: { description: 'Review not found' },
            },
        },
    },
};
