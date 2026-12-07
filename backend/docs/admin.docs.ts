// docs/admin.docs.js
const authHeader = [{ bearerAuth: [] }];

export default {
    '/admin/stats': {
        get: {
            tags: ['Admin'],
            summary: 'Dashboard statistics',
            security: authHeader,
            parameters: [
                {
                    name: 'days',
                    in: 'query',
                    description: 'Size of the revenue chart window',
                    schema: { type: 'integer', default: 30, maximum: 365 },
                },
            ],
            responses: {
                200: {
                    description: 'Totals, orders by status, daily revenue series, top products and recent orders',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    success: { type: 'boolean' },
                                    data: {
                                        type: 'object',
                                        properties: {
                                            totals: {
                                                type: 'object',
                                                properties: {
                                                    revenue: { type: 'number', example: 18450.5 },
                                                    orders: { type: 'integer', example: 132 },
                                                    products: { type: 'integer', example: 48 },
                                                    users: { type: 'integer', example: 260 },
                                                    reviews: { type: 'integer', example: 91 },
                                                },
                                            },
                                            ordersByStatus: { type: 'object' },
                                            revenueSeries: {
                                                type: 'array',
                                                items: {
                                                    type: 'object',
                                                    properties: {
                                                        date: { type: 'string', example: '2026-08-01' },
                                                        revenue: { type: 'number' },
                                                        orders: { type: 'integer' },
                                                    },
                                                },
                                            },
                                            topProducts: { type: 'array', items: { type: 'object' } },
                                            recentOrders: { type: 'array', items: { type: 'object' } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                403: { description: 'Admin only' },
            },
        },
    },

    '/admin/reviews': {
        get: {
            tags: ['Admin'],
            summary: 'Every review in the store (moderation feed)',
            security: authHeader,
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer' } },
                { name: 'limit', in: 'query', schema: { type: 'integer' } },
                { name: 'rating', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5 } },
            ],
            responses: {
                200: { description: 'Paginated reviews with product and reviewer attached' },
                403: { description: 'Admin only' },
            },
        },
    },

    '/admin/reviews/{reviewId}': {
        delete: {
            tags: ['Admin'],
            summary: 'Delete any review',
            description: 'The product rating is recalculated afterwards.',
            security: authHeader,
            parameters: [
                { name: 'reviewId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
                200: { description: 'Review deleted' },
                404: { description: 'Review not found' },
            },
        },
    },

    '/order/all': {
        get: {
            tags: ['Order'],
            summary: 'Every order in the store (admin)',
            security: authHeader,
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer' } },
                { name: 'limit', in: 'query', schema: { type: 'integer' } },
                {
                    name: 'status',
                    in: 'query',
                    schema: {
                        type: 'string',
                        enum: ['placed', 'shipped', 'canceled', 'delivered', 'refunded'],
                    },
                },
                { name: 'isPaid', in: 'query', schema: { type: 'boolean' } },
            ],
            responses: {
                200: { description: 'Paginated orders with the customer attached' },
                403: { description: 'Admin only' },
            },
        },
    },

    '/order/{orderId}/status': {
        patch: {
            tags: ['Order'],
            summary: 'Change the status of an order (admin)',
            description:
                'Moving an order to canceled or refunded returns the items to stock. ' +
                'A canceled or refunded order can no longer change status.',
            security: authHeader,
            parameters: [
                { name: 'orderId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['status'],
                            properties: {
                                status: {
                                    type: 'string',
                                    enum: ['placed', 'shipped', 'canceled', 'delivered', 'refunded'],
                                },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Updated order' },
                400: { description: 'Invalid transition' },
                403: { description: 'Admin only' },
            },
        },
    },

    '/product/{productId}': {
        patch: {
            tags: ['Product'],
            summary: 'Update a product (admin)',
            description: 'All fields optional. Uploading images replaces the existing ones.',
            security: authHeader,
            parameters: [
                { name: 'productId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            requestBody: {
                content: {
                    'multipart/form-data': {
                        schema: {
                            type: 'object',
                            properties: {
                                name: { type: 'string' },
                                description: { type: 'string' },
                                price: { type: 'number' },
                                discount: { type: 'number' },
                                availableItems: { type: 'number' },
                                category: { type: 'string' },
                                subCategory: { type: 'string' },
                                brand: { type: 'string' },
                                defaultImage: { type: 'string', format: 'binary' },
                                subImages: {
                                    type: 'array',
                                    items: { type: 'string', format: 'binary' },
                                },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Updated product' },
                403: { description: 'Not the product owner' },
                404: { description: 'Product not found' },
            },
        },
    },
};
