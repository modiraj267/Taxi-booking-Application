"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateFare = calculateFare;
exports.estimateFares = estimateFares;
const TARIFFS = {
    auto: {
        baseFare: 25,
        baseDistanceMeters: 1500,
        perKmRate: 12,
        perMinRate: 1,
        minFare: 30,
    },
    car: {
        baseFare: 40,
        baseDistanceMeters: 1500,
        perKmRate: 16,
        perMinRate: 1.5,
        minFare: 50,
    },
};
function calculateFare(vehicle, distanceMeters, durationSeconds) {
    const tariff = TARIFFS[vehicle];
    const extraKm = Math.max(0, (distanceMeters - tariff.baseDistanceMeters) / 1000);
    const distanceFare = Math.round(extraKm * tariff.perKmRate);
    const timeFare = Math.round((Math.max(0, durationSeconds) / 60) * tariff.perMinRate);
    const total = Math.max(tariff.minFare, tariff.baseFare + distanceFare + timeFare);
    return {
        currency: 'INR',
        baseFare: tariff.baseFare,
        distanceFare,
        timeFare,
        total,
    };
}
function estimateFares(distanceMeters, durationSeconds) {
    return {
        currency: 'INR',
        fares: {
            auto: calculateFare('auto', distanceMeters, durationSeconds),
            car: calculateFare('car', distanceMeters, durationSeconds),
        },
    };
}
//# sourceMappingURL=fare.service.js.map