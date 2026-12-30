import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type VehicleTypeKey = 'auto' | 'car';
export type PaymentMethodKey = 'cash' | 'wallet' | 'upi' | 'pay_at_drop' | 'gpay' | 'phonepe';

export interface SpotCoord {
  label: string;
  xRatio: number; // 0..1 relative map canvas coordinate
  yRatio: number; // 0..1 relative map canvas coordinate
}

export interface BookingDraftState {
  pickup: SpotCoord;
  destination: SpotCoord;
  selectedVehicle: VehicleTypeKey;
  paymentMethod: PaymentMethodKey;
  paymentLabel: string;
  scheduledAtLabel: string | null;
  promoCode: string | null;
}

const initialState: BookingDraftState = {
  pickup: {
    label: '',
    xRatio: 0.62,
    yRatio: 0.66,
  },
  destination: {
    label: '',
    xRatio: 0.34,
    yRatio: 0.24,
  },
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
    },
    setDestination(state, action: PayloadAction<Partial<SpotCoord>>) {
      state.destination = { ...state.destination, ...action.payload };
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
  setSelectedVehicle,
  setPaymentSelection,
  setScheduledAtLabel,
  setPromoCode,
  resetBookingDraft,
} = bookingDraftSlice.actions;

export default bookingDraftSlice.reducer;
