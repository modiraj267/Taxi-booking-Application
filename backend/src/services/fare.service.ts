export type FareVehicle = 'auto' | 'car';

export interface FareBreakdown {
  currency: 'INR';
  baseFare: number;
  distanceFare: number;
  timeFare: number;
  total: number;
}

interface VehicleTariff {
  baseFare: number;
  baseDistanceMeters: number;
  perKmRate: number;
  perMinRate: number;
  minFare: number;
}

const TARIFFS: Record<FareVehicle, VehicleTariff> = {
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

export function calculateFare(
  vehicle: FareVehicle,
  distanceMeters: number,
  durationSeconds: number,
): FareBreakdown {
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

export function estimateFares(distanceMeters: number, durationSeconds: number) {
  return {
    currency: 'INR' as const,
    fares: {
      auto: calculateFare('auto', distanceMeters, durationSeconds),
      car: calculateFare('car', distanceMeters, durationSeconds),
    },
  };
}
