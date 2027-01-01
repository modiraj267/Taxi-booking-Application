import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type VehicleTypeKey = 'auto' | 'car';
export type PaymentMethodKey = 'cash' | 'wallet' | 'upi' | 'pay_at_drop' | 'gpay' | 'phonepe';

export interface SpotCoord {
  label: string;
  address?: string;
  placeId?: string | null;
  city?: string | null;
  postalCode?: string | null;
  lat?: number | null;
  lng?: number | null;
  isManual?: boolean;
  xRatio: number; // legacy fallback ratio
  yRatio: number; // legacy fallback ratio
}

export interface FareEstimate {
  currency: 'INR';
  baseFare: number;
  distanceFare: number;
  timeFare: number;
  total: number;
}

export interface RouteSummaryState {
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
  routeKey: string;
  fares?: {
    auto: FareEstimate;
    car: FareEstimate;
  };
}

export interface CurrentLocationState {
  lat: number;
  lng: number;
  address?: string;
  shortName?: string;
  city?: string | null;
  postalCode?: string | null;
  permissionStatus: 'unknown' | 'granted' | 'denied' | 'disabled';
}

export interface BookingDraftState {
  pickup: SpotCoord;
  destination: SpotCoord;
  stops: SpotCoord[];
  currentLocation: CurrentLocationState | null;
  routeSummary: RouteSummaryState | null;
  selectedVehicle: VehicleTypeKey;
  paymentMethod: PaymentMethodKey;
  paymentLabel: string;
  scheduledAtLabel: string | null;
  promoCode: string | null;
}

export const MAX_ROUTE_STOPS = 5;

const initialState: BookingDraftState = {
  pickup: {
    label: '',
    address: '',
    placeId: null,
    city: null,
    postalCode: null,
    lat: null,
    lng: null,
    isManual: false,
    xRatio: 0.62,
    yRatio: 0.66,
  },
  destination: {
    label: '',
    address: '',
    placeId: null,
    city: null,
    postalCode: null,
    lat: null,
    lng: null,
    isManual: false,
    xRatio: 0.34,
    yRatio: 0.24,
  },
  stops: [],
  currentLocation: null,
  routeSummary: null,
  selectedVehicle: 'auto',
  paymentMethod: 'cash',
  paymentLabel: 'Cash',
  scheduledAtLabel: null,
  promoCode: null,
};

const bookingDraftSlice = createSlice({
  name: 'bookingDraft',
  initialState,
  reducers: {
    setPickup(state, action: PayloadAction<Partial<SpotCoord>>) {
      state.pickup = { ...state.pickup, ...action.payload };
      state.routeSummary = null;
    },
    setDestination(state, action: PayloadAction<Partial<SpotCoord>>) {
      state.destination = { ...state.destination, ...action.payload };
      state.routeSummary = null;
    },
    addStop(state, action: PayloadAction<Partial<SpotCoord> | undefined>) {
      if (state.stops.length >= MAX_ROUTE_STOPS) return;
      state.stops.push({
        label: '',
        address: '',
        placeId: null,
        lat: null,
        lng: null,
        xRatio: 0.5,
        yRatio: 0.5,
        ...action.payload,
      });
      state.routeSummary = null;
    },
    updateStop(state, action: PayloadAction<{ index: number; patch: Partial<SpotCoord> }>) {
      const existing = state.stops[action.payload.index];
      if (!existing) return;
      state.stops[action.payload.index] = { ...existing, ...action.payload.patch };
      state.routeSummary = null;
    },
    removeStop(state, action: PayloadAction<number>) {
      state.stops.splice(action.payload, 1);
      state.routeSummary = null;
    },
    setCurrentLocation(state, action: PayloadAction<CurrentLocationState | null>) {
      state.currentLocation = action.payload;
      if (!action.payload && !state.pickup.isManual) {
        state.pickup = { ...initialState.pickup };
        state.routeSummary = null;
      }
    },
    setRouteSummary(state, action: PayloadAction<RouteSummaryState | null>) {
      state.routeSummary = action.payload;
    },
    setSelectedVehicle(state, action: PayloadAction<VehicleTypeKey>) {
      state.selectedVehicle = action.payload;
    },
    setPaymentSelection(
      state,
      action: PayloadAction<{ method: PaymentMethodKey; label: string }>,
    ) {
      state.paymentMethod = action.payload.method;
      state.paymentLabel = action.payload.label;
    },
    setScheduledAtLabel(state, action: PayloadAction<string | null>) {
      state.scheduledAtLabel = action.payload;
    },
    setPromoCode(state, action: PayloadAction<string | null>) {
      state.promoCode = action.payload;
    },
    resetBookingDraft() {
      return initialState;
    },
  },
});

export const {
  setPickup,
  setDestination,
  addStop,
  updateStop,
  removeStop,
  setCurrentLocation,
  setRouteSummary,
  setSelectedVehicle,
  setPaymentSelection,
  setScheduledAtLabel,
  setPromoCode,
  resetBookingDraft,
} = bookingDraftSlice.actions;

export default bookingDraftSlice.reducer;
