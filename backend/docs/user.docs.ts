// docs/user.docs.js
const authHeader = [{ bearerAuth: [] }];

export default {
    '/user/profile': {
        get: {
            tags: ['User'],
            summary: 'Get the signed-in user profile',
            security: authHeader,
            responses: { 200: { description: 'User profile' }, 401: { description: 'Unauthorized' } },
        },
        patch: {
            tags: ['User'],
            summary: 'Update name / phone / gender',
            security: authHeader,
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            properties: {
                                userName: { type: 'string', example: 'mohamed' },
                                phone: { type: 'string', example: '01012345678' },
                                gender: { type: 'string', enum: ['male', 'female'] },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Updated profile' },
                409: { description: 'userName already taken' },
            },
        },
        delete: {
            tags: ['User'],
            summary: 'Delete the account (soft delete)',
            security: authHeader,
            responses: { 200: { description: 'Account deleted' } },
        },
    },

    '/user/password': {
        patch: {
            tags: ['User'],
            summary: 'Change password (logs out every session)',
            security: authHeader,
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['oldPassword', 'newPassword', 'confirmPassword'],
                            properties: {
                                oldPassword: { type: 'string' },
                                newPassword: { type: 'string' },
                                confirmPassword: { type: 'string' },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Password updated' },
                400: { description: 'Old password is incorrect' },
            },
        },
    },

    '/user/profile-image': {
        patch: {
            tags: ['User'],
            summary: 'Upload a new avatar',
            security: authHeader,
            requestBody: {
                required: true,
                content: {
                    'multipart/form-data': {
                        schema: {
                            type: 'object',
                            properties: { profileImage: { type: 'string', format: 'binary' } },
                        },
                    },
                },
            },
            responses: { 200: { description: 'Updated profile' } },
        },
    },

    '/user': {
        get: {
            tags: ['User'],
            summary: 'List users (admin)',
            security: authHeader,
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer' } },
                { name: 'limit', in: 'query', schema: { type: 'integer' } },
            ],
            responses: { 200: { description: 'Paginated users' }, 403: { description: 'Admin only' } },
        },
    },

    '/user/{userId}/role': {
        patch: {
            tags: ['User'],
            summary: 'Promote or demote a user (admin)',
            security: authHeader,
            parameters: [{ name: 'userId', in: 'path', required: true, schema: { type: 'string' } }],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['role'],
                            properties: { role: { type: 'string', enum: ['admin', 'user'] } },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Role updated' },
                400: { description: 'Cannot change your own role' },
            },
        },
    },
};
