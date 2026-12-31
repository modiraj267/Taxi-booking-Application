import { CustomerTrip } from './CustomerTrip';
import { useDispatchState } from '../../services/api/ridesApi';
import { useDeviceLocation } from '../../services/useDeviceLocation';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
  const location = useDeviceLocation();
  const dispatchState = useDispatchState();
  const previousRide = useRef<string | undefined>(undefined);
  useEffect(() => {
    const snapshot = dispatchState.data;
    if (!snapshot) return;
    if (snapshot.ride) {
      previousRide.current = snapshot.ride.id;
    } else if (previousRide.current && previousRide.current === snapshot.last?.id) {
      previousRide.current = undefined;
      const status = snapshot.last.status;
      setSheet(status === 'completed'
        ? { title: 'Trip completed', message: 'Your ride has ended.' }
        : status === 'expired'
          ? { title: 'No driver accepted', message: 'Try requesting another ride.' }
          : { title: 'Ride cancelled', message: 'You can now request another ride.' });
    }
  }, [dispatchState.data]);
  const [locError, setLocError] = useState<string | null>(null);
  const manualPickupRef = useRef(Boolean(draft.pickup.isManual));

  useEffect(() => {
    manualPickupRef.current = Boolean(draft.pickup.isManual);
  }, [draft.pickup.isManual]);

  const openInfo = (title: string, message: string) => setSheet({ title, message });

  useEffect(() => {
    setLocError(null);
    if (!location.gps) {
      dispatch(setCurrentLocation(null));
      return;
    }
    let active = true;
    const { lat, lng } = location.gps;
    async function updatePickup() {
      dispatch(
        setCurrentLocation({
          lat,
          lng,
          permissionStatus: 'granted',
        }),
      );

      try {
        const geo = await triggerReverseGeocode({ lat, lng }).unwrap();
        if (!active) return;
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
        if (!active) return;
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
    }
    void updatePickup();
    return () => { active = false; };
  }, [dispatch, triggerReverseGeocode, location.gps]);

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
      {dispatchState.data?.ride ? (
        <CustomerTrip ride={dispatchState.data.ride} location={dispatchState.data.location}
          offline={dispatchState.isError} refresh={() => void dispatchState.refetch()} />
      ) : activeTab === 'home' ? (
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
              retryLabel={location.action}
              loading={location.loading}
              errorMessage={location.message ?? locError}
              onRecenter={location.retry}
              onPressRetry={location.retry}
              onPressManualPickup={() =>
                router.push({
                  pathname: '/(customer)/choose-destination',
                  params: { field: 'pickup' },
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
