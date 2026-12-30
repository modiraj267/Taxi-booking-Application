import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUser } from '../../types';

export interface PendingChallenge {
  challengeId: string;
  channel: 'EMAIL' | 'PHONE';
  target: string;
  maskedTarget: string;
  deliveryMode?: 'CONSOLE' | 'SMS' | 'EMAIL';
  expiresAt?: string;
  resendAvailableAt: string;
  intent: 'LOGIN' | 'REGISTER';
}

export interface AuthState {
  status: 'bootstrapping' | 'unauthenticated' | 'authenticated';
  user: AuthUser | null;
  accessToken: string | null;
  hasSeenOnboarding: boolean;
  restrictionMessage: string | null;
  loginChannel: 'EMAIL' | 'PHONE' | null;
  pendingChallenge: PendingChallenge | null;
}

const initialState: AuthState = {
  status: 'bootstrapping',
  user: null,
  accessToken: null,
  hasSeenOnboarding: false,
  restrictionMessage: null,
  loginChannel: null,
  pendingChallenge: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setBootstrapped(state, action: PayloadAction<{ hasSeenOnboarding: boolean }>) {
      state.hasSeenOnboarding = action.payload.hasSeenOnboarding;
      if (state.status === 'bootstrapping') state.status = 'unauthenticated';
    },
    setOnboardingSeen(state) {
      state.hasSeenOnboarding = true;
    },
    setPendingChallenge(state, action: PayloadAction<AuthState['pendingChallenge']>) {
      state.pendingChallenge = action.payload;
      if (action.payload) {
        state.loginChannel = action.payload.channel;
      }
    },
    setAuthenticated(state, action: PayloadAction<{ user: AuthUser; accessToken: string }>) {
      state.status = 'authenticated';
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.pendingChallenge = null;
      state.restrictionMessage = null;
    },
    updateUser(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload;
    },
    setUnauthenticated(state, action: PayloadAction<{ message?: string | null } | undefined>) {
      state.status = 'unauthenticated';
      state.user = null;
      state.accessToken = null;
      state.loginChannel = null;
      state.pendingChallenge = null;
      state.restrictionMessage = action?.payload?.message ?? null;
    },
    clearRestrictionMessage(state) {
      state.restrictionMessage = null;
    },
  },
});

export const {
  setBootstrapped,
  setOnboardingSeen,
  setPendingChallenge,
  setAuthenticated,
  updateUser,
  setUnauthenticated,
  clearRestrictionMessage,
} = authSlice.actions;

export default authSlice.reducer;
