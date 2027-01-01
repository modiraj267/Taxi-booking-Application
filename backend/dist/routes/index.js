"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildApiRouter = buildApiRouter;
const rides_routes_1 = require("./rides.routes");
const express_1 = require("express");
const admin_routes_1 = require("./admin.routes");
const auth_routes_1 = require("./auth.routes");
const health_routes_1 = require("./health.routes");
const maps_routes_1 = require("./maps.routes");
const user_routes_1 = require("./user.routes");
function buildApiRouter() {
    const router = (0, express_1.Router)();
    router.use('/health', health_routes_1.healthRoutes);
    router.use('/auth', auth_routes_1.authRoutes);
    router.use('/users', user_routes_1.userRoutes);
    router.use('/maps', maps_routes_1.mapsRoutes);
    router.use('/rides', rides_routes_1.rideRoutes);
    router.use('/admin', admin_routes_1.adminRoutes);
    return router;
}
//# sourceMappingURL=index.js.map