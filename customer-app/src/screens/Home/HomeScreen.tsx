import * as Location from 'expo-location';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { BottomTabBar, type CustomerTabKey } from '../../components/BottomTabBar';
import { AccountTab } from '../../components/customer/AccountTab';
import { TripsTab } from '../../components/customer/TripsTab';
import { DestinationEntry } from '../../components/home/DestinationEntry';
import { LocationPreview } from '../../components/home/LocationPreview';
import { OfferCarousel } from '../../components/home/OfferCarousel';
import { RideHeader } from '../../components/home/RideHeader';
import { RideSuggestions } from '../../components/home/RideSuggestions';
import { useLogoutMutation } from '../../services/api/authApi';
import { baseApi } from '../../services/api/baseApi';
import { useLazyReverseGeocodeQuery } from '../../services/api/mapsApi';
import { storageService } from '../../services/storageService';
import { useAppDispatch, useAppSelector } from '../../store';
import { setUnauthenticated } from '../../store/slices/authSlice';
import { setCurrentLocation, setPickup } from '../../store/slices/bookingDraftSlice';
import { spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';

export function HomeScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();
  const [triggerReverseGeocode] = useLazyReverseGeocodeQuery();

  const [activeTab, setActiveTab] = useState<CustomerTabKey>('home');
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const manualPickupRef = useRef(Boolean(draft.pickup.isManual));

  useEffect(() => {
    manualPickupRef.current = Boolean(draft.pickup.isManual);
  }, [draft.pickup.isManual]);

  const openInfo = (title: string, message: string) => setSheet({ title, message });

  const resolveCurrentLocation = useCallback(async () => {
    setLocLoading(true);
    setLocError(null);
    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
      if (!servicesEnabled) {
        dispatch(
          setCurrentLocation({
            lat: draft.currentLocation?.lat ?? 23.0225,
            lng: draft.currentLocation?.lng ?? 72.5714,
            permissionStatus: 'disabled',
          }),
        );
        return;
      }

      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        dispatch(
          setCurrentLocation({
            lat: draft.currentLocation?.lat ?? 23.0225,
            lng: draft.currentLocation?.lng ?? 72.5714,
            permissionStatus: 'denied',
          }),
        );
        return;
      }

      const lastKnown = await Location.getLastKnownPositionAsync().catch(() => null);
      const position =
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }).catch(() => null)) ?? lastKnown;

      if (!position) {
        setLocError('Unable to determine GPS position. Set pickup manually.');
        return;
      }

      const { latitude: lat, longitude: lng } = position.coords;
      dispatch(
        setCurrentLocation({
          lat,
          lng,
          permissionStatus: 'granted',
        }),
      );

      try {
        const geo = await triggerReverseGeocode({ lat, lng }).unwrap();
        dispatch(
          setCurrentLocation({
            lat,
            lng,
            address: geo.address,
            shortName: geo.shortName,
            city: geo.city,
            postalCode: geo.postalCode,
            permissionStatus: 'granted',
          }),
        );
        if (!manualPickupRef.current) {
          dispatch(
            setPickup({
              label: geo.shortName || geo.address,
              address: geo.address,
              city: geo.city,
              postalCode: geo.postalCode,
              lat,
              lng,
              isManual: false,
            }),
          );
        }
      } catch {
        setLocError('Could not resolve street address. You can still set pickup manually.');
        if (!manualPickupRef.current) {
          dispatch(
            setPickup({
              label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
              lat,
              lng,
              isManual: false,
            }),
          );
        }
      }
    } catch {
      setLocError('Location service unavailable. Set pickup manually.');
    } finally {
      setLocLoading(false);
    }
  }, [dispatch, triggerReverseGeocode]);

  useEffect(() => {
    void resolveCurrentLocation();
  }, [resolveCurrentLocation]);

  const handleLogout = async () => {
    const rt = await storageService.getRefreshToken();
    if (rt) await logout({ refreshToken: rt }).catch(() => undefined);
    await storageService.clearTokens();
    await storageService.clearPendingChallenge();
    dispatch(baseApi.util.resetApiState());
    dispatch(setUnauthenticated());
    router.replace('/(auth)/login');
  };

  const pickupCenter =
    draft.pickup.isManual && typeof draft.pickup.lat === 'number' && typeof draft.pickup.lng === 'number'
      ? { lat: draft.pickup.lat, lng: draft.pickup.lng }
      : draft.currentLocation
        ? { lat: draft.currentLocation.lat, lng: draft.currentLocation.lng }
        : null;

  const currentMarker =
    draft.currentLocation && draft.currentLocation.permissionStatus === 'granted'
      ? { lat: draft.currentLocation.lat, lng: draft.currentLocation.lng }
      : null;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      {activeTab === 'home' ? (
        <>
          <RideHeader
            onPressScanQr={() =>
              openInfo(
                'Scan Driver QR',
                'Camera QR scanning is not enabled in this phase. It will launch alongside live driver dispatch.',
              )
            }
          />
          <ScrollView contentContainerStyle={styles.homeScroll} showsVerticalScrollIndicator={false}>
            <DestinationEntry
              onPressSearch={() => router.push('/(customer)/choose-destination' as Href)}
              onPressSchedule={() =>
                router.push({
                  pathname: '/(customer)/choose-ride',
                  params: { mode: 'schedule' },
                } as Href)
              }
            />
            <LocationPreview
              center={pickupCenter}
              currentLocation={currentMarker}
              addressLabel={
                draft.pickup.label ||
                draft.currentLocation?.shortName ||
                draft.currentLocation?.address
              }
              permissionStatus={draft.currentLocation?.permissionStatus}
              loading={locLoading}
              errorMessage={locError}
              onRecenter={() => void resolveCurrentLocation()}
              onPressRetry={() => void resolveCurrentLocation()}
              onPressManualPickup={() =>
                router.push({
                  pathname: '/(customer)/confirm-spot',
                  params: { stage: 'confirm_pickup', returnOnConfirm: 'back' },
                } as Href)
              }
              onPressMap={() => router.push('/(customer)/choose-destination' as Href)}
            />
            <RideSuggestions
              onPressLocalRide={() => router.push('/(customer)/choose-destination' as Href)}
              onPressUnavailable={(option) =>
                openInfo(option, `${option} booking is not enabled on the backend yet.`)
              }
            />
            <OfferCarousel
              onPressKnowMore={() =>
                openInfo(
                  'Your Price, your ride!',
                  'Flexible fare negotiation will be introduced when live ride booking launches. No fares or discounts are active yet.',
                )
              }
            />
          </ScrollView>
        </>
      ) : activeTab === 'trips' ? (
        <TripsTab />
      ) : (
        <AccountTab
          onConfirmLogout={() => void handleLogout()}
          loggingOut={loggingOut}
        />
      )}

      <BottomTabBar activeTab={activeTab} onSelectTab={setActiveTab} />

      <AvailabilitySheet
        visible={Boolean(sheet)}
        title={sheet?.title ?? ''}
        message={sheet?.message ?? ''}
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  homeScroll: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
});
