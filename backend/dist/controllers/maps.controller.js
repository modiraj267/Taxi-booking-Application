"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapsController = void 0;
const maps_service_1 = require("../services/maps.service");
exports.mapsController = {
    async autocomplete(req, res) {
        const query = req.query;
        const data = await maps_service_1.mapsService.autocomplete(query);
        res.status(200).json(data);
    },
    async placeDetails(req, res) {
        const query = req.query;
        const data = await maps_service_1.mapsService.placeDetails(query.placeId);
        res.status(200).json(data);
    },
    async reverseGeocode(req, res) {
        const query = req.query;
        const data = await maps_service_1.mapsService.reverseGeocode(query);
        res.status(200).json(data);
    },
    async route(req, res) {
        const body = req.body;
        const data = await maps_service_1.mapsService.route(body);
        res.status(200).json(data);
    },
};
//# sourceMappingURL=maps.controller.js.map