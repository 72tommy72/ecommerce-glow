// docs/post.docs.ts
const authHeader = [{ bearerAuth: [] }];

const postBody = {
    type: 'object',
    required: ['title', 'content'],
    properties: {
        title: { type: 'string', minLength: 3, maxLength: 120 },
        excerpt: {
            type: 'string',
            maxLength: 300,
            description: 'Omit it and the opening of the body is used instead.',
        },
        content: { type: 'string', minLength: 20, description: 'Plain text; blank lines split paragraphs.' },
        status: { type: 'string', enum: ['draft', 'published'], default: 'draft' },
        coverImage: { type: 'string', format: 'binary' },
    },
};

export default {
    '/post': {
        get: {
            tags: ['Journal'],
            summary: 'Published entries, newest first',
            description: 'Public. Drafts never appear here.',
            security: [],
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
                { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } },
            ],
            responses: { 200: { description: 'Paginated entries with the author attached' } },
        },
        post: {
            tags: ['Journal'],
            summary: 'Create an entry',
            description: 'Admin only. Send as multipart when a cover image is attached.',
            security: authHeader,
            requestBody: {
                required: true,
                content: { 'multipart/form-data': { schema: postBody } },
            },
            responses: {
                201: { description: 'Entry created' },
                403: { description: 'Admin only' },
            },
        },
    },

    '/post/all': {
        get: {
            tags: ['Journal'],
            summary: 'Every entry, drafts included',
            description: 'Admin only. Declared before /post/{slug} so the literal path wins.',
            security: authHeader,
            parameters: [
                { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
                { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } },
            ],
            responses: { 200: { description: 'Paginated entries' }, 403: { description: 'Admin only' } },
        },
    },

    '/post/{slug}': {
        get: {
            tags: ['Journal'],
            summary: 'A single entry by slug',
            description: 'Public. A draft answers 404 unless the request carries an admin session.',
            security: [],
            parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'The entry' }, 404: { description: 'Not found' } },
        },
    },

    '/post/{postId}': {
        patch: {
            tags: ['Journal'],
            summary: 'Update an entry',
            description:
                'Admin only. Renaming the title regenerates the slug; publishing stamps publishedAt once.',
            security: authHeader,
            parameters: [{ name: 'postId', in: 'path', required: true, schema: { type: 'string' } }],
            requestBody: { content: { 'multipart/form-data': { schema: postBody } } },
            responses: { 200: { description: 'Entry updated' }, 404: { description: 'Not found' } },
        },
        delete: {
            tags: ['Journal'],
            summary: 'Delete an entry',
            description: 'Admin only. The cover image is removed from Cloudinary as well.',
            security: authHeader,
            parameters: [{ name: 'postId', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'Entry deleted' }, 404: { description: 'Not found' } },
        },
    },
};
