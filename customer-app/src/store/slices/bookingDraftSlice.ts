import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type VehicleTypeKey = 'BIKE' | 'AUTO' | 'MINI' | 'SEDAN' | 'SUV';
export type PaymentMethodKey = 'cash' | 'wallet' | 'upi' | 'pay_at_drop' | 'gpay' | 'phonepe';

export interface SpotCoord {
  label: string;
  address?: string;
  city?: string | null;
  placeId?: string;
  lat: number | null;
  lng: number | null;
}

export interface BookingDraftState {
  pickup: SpotCoord;
  destination: SpotCoord;
  routePolyline: string | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  selectedVehicle: VehicleTypeKey;
  paymentMethod: PaymentMethodKey;
  paymentLabel: string;
  scheduledAtLabel: string | null;
  promoCode: string | null;
}

const initialState: BookingDraftState = {
  pickup: {
    label: '',
    lat: null,
    lng: null,
  },
  destination: {
    label: '',
    lat: null,
    lng: null,
  },
  routePolyline: null,
  distanceMeters: null,
  durationSeconds: null,
  selectedVehicle: 'AUTO',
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
      if (action.payload.lat !== undefined || action.payload.lng !== undefined) {
        state.routePolyline = null;
        state.distanceMeters = null;
        state.durationSeconds = null;
      }
    },
    setDestination(state, action: PayloadAction<Partial<SpotCoord>>) {
      state.destination = { ...state.destination, ...action.payload };
      if (action.payload.lat !== undefined || action.payload.lng !== undefined) {
        state.routePolyline = null;
        state.distanceMeters = null;
        state.durationSeconds = null;
      }
    },
    setRouteSummary(
      state,
      action: PayloadAction<{
        polyline: string | null;
        distanceMeters: number | null;
        durationSeconds: number | null;
      }>,
    ) {
      state.routePolyline = action.payload.polyline;
      state.distanceMeters = action.payload.distanceMeters;
      state.durationSeconds = action.payload.durationSeconds;
    },
    clearRoute(state) {
      state.routePolyline = null;
      state.distanceMeters = null;
      state.durationSeconds = null;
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
  setRouteSummary,
  clearRoute,
  setSelectedVehicle,
  setPaymentSelection,
  setScheduledAtLabel,
  setPromoCode,
  resetBookingDraft,
} = bookingDraftSlice.actions;

export default bookingDraftSlice.reducer;
