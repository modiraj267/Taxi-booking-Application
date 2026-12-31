"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildOpenApiSpec = buildOpenApiSpec;
const env_1 = require("../config/env");
const paths_1 = require("./paths");
const schemas_1 = require("./schemas");
function buildOpenApiSpec() {
    const env = (0, env_1.getEnv)();
    return {
        openapi: '3.0.3',
        info: {
            title: 'Taxi Platform API (Auth to Home Scope)',
            version: '1.0.0',
            description: 'Shared Node.js + Express 5 + MongoDB + Redis backend serving the separate Taxi Customer App, Taxi Driver App, and Admin Panel. Covers Authentication, Profile Completion, Health Probes, and Admin Overview only.',
        },
        servers: [{ url: `http://localhost:${env.PORT}${env.API_PREFIX}`, description: 'Local API Server' }],
        tags: [
            { name: 'Health' },
            { name: 'Authentication' },
            { name: 'User Profile' },
            { name: 'Maps' },
            { name: 'Admin Authentication' },
            { name: 'Admin Dashboard' },
            { name: 'Admin Users & Lifecycle' },
            { name: 'Admin Customers' },
            { name: 'Admin Drivers' },
            { name: 'Admin Sessions' },
            { name: 'Admin RBAC' },
            { name: 'Admin Security & Audit' },
            { name: 'Admin Reports' },
            { name: 'Admin System' },
        ],
        components: {
            securitySchemes: {
                BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
                AdminCookieAuth: { type: 'apiKey', in: 'cookie', name: 'taxi_admin_sid' },
            },
            schemas: schemas_1.swaggerSchemas,
        },
        paths: paths_1.swaggerPaths,
    };
}
//# sourceMappingURL=openapi.js.map