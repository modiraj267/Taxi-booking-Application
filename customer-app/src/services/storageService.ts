import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'taxi_customer_access_token';
const REFRESH_KEY = 'taxi_customer_refresh_token';
const ONBOARDED_KEY = 'taxi_customer_onboarded';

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
  setOnboarded: () => SecureStore.setItemAsync(ONBOARDED_KEY, '1'),
  async isOnboarded(): Promise<boolean> {
    return (await SecureStore.getItemAsync(ONBOARDED_KEY)) === '1';
  },
};
