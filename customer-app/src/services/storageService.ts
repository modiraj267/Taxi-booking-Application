import * as SecureStore from 'expo-secure-store';
import type { PendingChallenge } from '../store/slices/authSlice';

const ACCESS_KEY = 'taxi_customer_access_token';
const REFRESH_KEY = 'taxi_customer_refresh_token';
const ONBOARDED_KEY = 'taxi_customer_onboarded';
const PENDING_CHALLENGE_KEY = 'taxi_customer_pending_challenge';

export const storageService = {
  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
    ]);
  },
  getAccessToken: () => SecureStore.getItemAsync(ACCESS_KEY),
  getRefreshToken: () => SecureStore.getItemAsync(REFRESH_KEY),
  async clearTokens(): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
    ]);
  },
  async savePendingChallenge(challenge: PendingChallenge): Promise<void> {
    await SecureStore.setItemAsync(PENDING_CHALLENGE_KEY, JSON.stringify(challenge));
  },
  async getPendingChallenge(): Promise<PendingChallenge | null> {
    try {
      const raw = await SecureStore.getItemAsync(PENDING_CHALLENGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PendingChallenge;
      if (!parsed?.challengeId) return null;
      if (parsed.expiresAt && Date.parse(parsed.expiresAt) <= Date.now()) {
        await SecureStore.deleteItemAsync(PENDING_CHALLENGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },
  async clearPendingChallenge(): Promise<void> {
    await SecureStore.deleteItemAsync(PENDING_CHALLENGE_KEY);
  },
  setOnboarded: () => SecureStore.setItemAsync(ONBOARDED_KEY, '1'),
  async isOnboarded(): Promise<boolean> {
    return (await SecureStore.getItemAsync(ONBOARDED_KEY)) === '1';
  },
};
