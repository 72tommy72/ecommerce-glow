// docs/contact.docs.ts
export default {
    '/contact': {
        post: {
            tags: ['Contact'],
            summary: 'Send a message to the shop mailbox',
            description:
                'Public, throttled to 5 messages per IP every 15 minutes. The visitor becomes the ' +
                'reply-to; the envelope sender stays the configured account, since sending as the ' +
                'visitor would be spoofing.',
            security: [],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['name', 'email', 'subject', 'message'],
                            properties: {
                                name: { type: 'string', minLength: 2, maxLength: 60 },
                                email: { type: 'string', format: 'email' },
                                subject: { type: 'string', minLength: 3, maxLength: 120 },
                                message: { type: 'string', minLength: 10, maxLength: 2000 },
                            },
                        },
                    },
                },
            },
            responses: {
                200: { description: 'Message accepted for delivery' },
                429: { description: 'Too many messages from this address' },
                500: { description: 'Mail is not configured or delivery failed' },
            },
        },
    },
};
