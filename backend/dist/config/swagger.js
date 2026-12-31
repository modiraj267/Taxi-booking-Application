"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mountSwagger = mountSwagger;
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const env_1 = require("./env");
const openapi_1 = require("../swagger/openapi");
function mountSwagger(app) {
    if (!(0, env_1.isSwaggerEnabled)())
        return;
    const spec = (0, openapi_1.buildOpenApiSpec)();
    app.get('/openapi.json', (_req, res) => {
        res.status(200).json(spec);
    });
    app.get('/api-docs', (_req, res) => {
        res.redirect(302, '/docs');
    });
    app.use('/docs', swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(spec, {
        customSiteTitle: 'Taxi Platform API Docs',
        swaggerOptions: { persistAuthorization: true },
    }));
}
//# sourceMappingURL=swagger.js.map