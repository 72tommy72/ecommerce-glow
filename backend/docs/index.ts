// docs/index.js
import swaggerJSDoc from 'swagger-jsdoc';
import authDocs from './auth.docs.js';
import brandDocs from './brand.docs.js';
import cartDocs from './cart.docs.js';
import categoryDocs from './category.docs.js';
import productDocs from './product.docs.js';
import orderDocs from './order.docs.js';
import couponDocs from './coupon.docs.js';
import subCategoryDocs from './subCategory.docs.js';
import reviewDocs from './review.docs.js';
import phase2Docs from './phase2.docs.js';
import userDocs from './user.docs.js';
import wishlistDocs from './wishlist.docs.js';
import oauthDocs from './oauth.docs.js';
import adminDocs from './admin.docs.js';
import postDocs from './post.docs.js';
import contactDocs from './contact.docs.js';
import polishDocs from './polish.docs.js';

type PathItem = Record<string, unknown>;
type PathsObject = Record<string, PathItem>;

/**
 * Merges path objects one level deep, so two files can describe
 * different HTTP methods of the same path without overwriting each other.
 */
const mergePaths = (...sources: PathsObject[]): PathsObject =>
    sources.reduce<PathsObject>((merged, source) => {
        Object.entries(source).forEach(([path, methods]) => {
            merged[path] = { ...(merged[path] ?? {}), ...methods };
        });
        return merged;
    }, {});

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'E-Commerce API',
            version: '1.0.0',
            description: 'API documentation for E-Commerce app',
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Development server',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
        security: [{ bearerAuth: [] }],
        paths: mergePaths(
            authDocs,
            postDocs,
            contactDocs,
            polishDocs,
            brandDocs,
            cartDocs,
            categoryDocs,
            productDocs,
            orderDocs,
            couponDocs,
            subCategoryDocs,
            reviewDocs,
            phase2Docs,
            userDocs,
            wishlistDocs,
            oauthDocs,
            adminDocs
        ),
    },
    apis: [],
};

const swaggerSpec = swaggerJSDoc(options);

export default swaggerSpec;
