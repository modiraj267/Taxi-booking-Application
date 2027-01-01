import { InteractiveMap } from '../../components/map/InteractiveMap';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import {
  useLazyAutocompletePlacesQuery,
  type AutocompletePlaceItem,
} from '../../services/api/mapsApi';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  MAX_ROUTE_STOPS,
  addStop,
  removeStop,
  setDestination,
  setPickup,
  updateStop,
} from '../../store/slices/bookingDraftSlice';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { formatDistanceKm } from '../../utils/maps';

type ActiveField = { type: 'pickup' } | { type: 'destination' } | { type: 'stop'; index: number };

export function ChooseDestinationScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);

  const { field } = useLocalSearchParams<{ field?: string }>();
  const [focusedField, setFocusedField] = useState<ActiveField>({
    type: field === 'pickup' ? 'pickup' : 'destination',
  });
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);
  const [suggestions, setSuggestions] = useState<AutocompletePlaceItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [triggerAutocomplete] = useLazyAutocompletePlacesQuery();

  const activeQueryRef = useRef<{ abort: () => void } | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (
      !draft.pickup.isManual &&
      !draft.pickup.label &&
      draft.currentLocation &&
      (draft.currentLocation.shortName || draft.currentLocation.address)
    ) {
      dispatch(
        setPickup({
          label: draft.currentLocation.shortName || draft.currentLocation.address || '',
          address: draft.currentLocation.address || '',
          city: draft.currentLocation.city ?? null,
          postalCode: draft.currentLocation.postalCode ?? null,
          lat: draft.currentLocation.lat,
          lng: draft.currentLocation.lng,
          isManual: false,
        }),
      );
    }
  }, [dispatch, draft.currentLocation, draft.pickup.isManual, draft.pickup.label]);

  const automatic = !draft.pickup.isManual && draft.pickup.lat != null;
  const activePlace = focusedField.type === 'stop'
    ? draft.stops[focusedField.index]
    : draft[focusedField.type];
  const activeQueryText = activePlace?.lat == null ? activePlace?.label ?? '' : '';
  const gps = draft.currentLocation?.permissionStatus === 'granted' ? draft.currentLocation : null;
  const biasLat = draft.pickup.lat ?? gps?.lat;
  const biasLng = draft.pickup.lng ?? gps?.lng;

  useEffect(() => {
    const q = activeQueryText.trim();
    const seq = ++requestSeqRef.current;
    setSuggestions([]);
    setHasSearched(false);
    setSearchError(null);
    if (q.length < 2) {
      activeQueryRef.current?.abort();
      activeQueryRef.current = null;
      setSuggestions([]);
      setSearchLoading(false);
      setSearchError(null);
      setHasSearched(false);
      return;
    }

    const timer = setTimeout(() => {
      const req = triggerAutocomplete({
        q,
        lat: typeof biasLat === 'number' ? biasLat : undefined,
        lng: typeof biasLng === 'number' ? biasLng : undefined,
        limit: 10,
      });
      activeQueryRef.current = req;

      req
        .unwrap()
        .then((res) => {
          if (seq !== requestSeqRef.current) return;
          setSuggestions(res.items);
          setHasSearched(true);
        })
        .catch((err: { name?: string; status?: number | string; data?: { message?: string } }) => {
          if (seq !== requestSeqRef.current || err?.name === 'AbortError') return;
          setSuggestions([]);
          setHasSearched(true);
          setSearchError(
            err?.status === 'FETCH_ERROR'
              ? 'Offline or network error. Check your connection and retry.'
              : err?.data?.message || 'Unable to load place suggestions.',
          );
        })
        .finally(() => {
          if (seq === requestSeqRef.current) {
            setSearchLoading(false);
          }
        });
    }, 350);

    return () => {
      clearTimeout(timer);
      ++requestSeqRef.current;
      activeQueryRef.current?.abort();
    };
  }, [activeQueryText, focusedField, biasLat, biasLng, triggerAutocomplete]);

  const applyFieldPatch = (
    field: ActiveField,
    patch: {
      label: string;
      address: string;
      placeId: string;
      city: string | null;
      postalCode: string | null;
      lat: number;
      lng: number;
    },
  ) => {
    if (field.type === 'pickup') {
      dispatch(setPickup({ ...patch, isManual: true }));
    } else if (field.type === 'destination') {
      dispatch(setDestination({ ...patch, isManual: true }));
    } else {
      dispatch(updateStop({ index: field.index, patch: { ...patch, isManual: true } }));
    }
  };

  const handleSelectSuggestion = (item: AutocompletePlaceItem) => {
    applyFieldPatch(focusedField, {
      label: item.title, address: item.address, placeId: item.placeId,
      city: item.city, postalCode: item.postalCode, lat: item.lat, lng: item.lng,
    });
    setSuggestions([]);
    Keyboard.dismiss();
  };

  const openInfo = (title: string, message: string) => {
    Keyboard.dismiss();
    setSheet({ title, message });
  };

  const hasValidPickup =
    typeof draft.pickup.lat === 'number' && typeof draft.pickup.lng === 'number';
  const hasValidDestination =
    typeof draft.destination.lat === 'number' && typeof draft.destination.lng === 'number';
  const canContinue = hasValidPickup && hasValidDestination &&
    draft.stops.every(stop => !stop.label.trim() || (stop.lat != null && stop.lng != null));

  const openMapPicker = () => {
    const stage = focusedField.type === 'pickup' ? 'confirm_pickup' : 'confirm_drop';
    router.push({
      pathname: '/(customer)/confirm-spot',
      params: {
        stage,
        returnOnConfirm: 'back',
        ...(focusedField.type === 'stop' ? { stopIndex: String(focusedField.index) } : {}),
      },
    } as Href);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <CustomHeader title="Choose Destination" elevated align="left" onBack={() => router.back()} />

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.inputsWrap}>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    focusedField.type === 'pickup' ? colors.accentDark : colors.borderStrong,
                  borderWidth: focusedField.type === 'pickup' ? 1.5 : 1,
                },
              ]}
            >
              <View style={[styles.pickupRing, { borderColor: colors.accentDark }]} />
              <View style={{ flex: 1, paddingVertical: 6 }}>
              <TextInput maxLength={120} autoCorrect={false}
                selectTextOnFocus={automatic}
                autoFocus={field === 'pickup'}
                value={automatic ? 'Current Location' : draft.pickup.label}
                onChangeText={(txt) =>
                  dispatch(setPickup({ label: txt, lat: null, lng: null, placeId: null, isManual: true }))
                }
                onFocus={() => setFocusedField({ type: 'pickup' })}
                placeholder="Choose pick up point"
                placeholderTextColor={colors.textMuted}
                style={[typography.body, { color: colors.textPrimary, paddingVertical: 4 }]}
                returnKeyType="next"
              />
              {automatic && (
                <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={2}>
                  {draft.pickup.label}
                </Text>
              )}
              </View>
              {draft.pickup.label.length > 0 ? (
                <Pressable
                  onPress={() =>
                    dispatch(
                      setPickup({
                        label: '',
                        address: '',
                        placeId: null,
                        lat: null,
                        lng: null,
                        isManual: true,
                      }),
                    )
                  }
                  hitSlop={8}
                  accessibilityLabel="Clear pickup"
                >
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {draft.stops.map((stop, idx) => (
              <View
                key={`stop-${idx}`}
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor:
                      focusedField.type === 'stop' && focusedField.index === idx
                        ? colors.accentDark
                        : colors.borderStrong,
                    borderWidth: focusedField.type === 'stop' && focusedField.index === idx ? 1.5 : 1,
                  },
                ]}
              >
                <View style={[styles.stopBadge, { backgroundColor: colors.textPrimary }]}>
                  <Text style={styles.stopBadgeText}>{idx + 1}</Text>
                </View>
                <TextInput maxLength={120} autoCorrect={false}
                  value={stop.label}
                  onChangeText={(txt) =>
                    dispatch(
                      updateStop({
                        index: idx,
                        patch: { label: txt, lat: null, lng: null, placeId: null, isManual: true },
                      }),
                    )
                  }
                  onFocus={() => setFocusedField({ type: 'stop', index: idx })}
                  placeholder={`Stop ${idx + 1}`}
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.textPrimary }]}
                />
                <Pressable
                  onPress={() => {
                    dispatch(removeStop(idx));
                    if (focusedField.type !== 'stop') return;
                    if (focusedField.index === idx) {
                      Keyboard.dismiss();
                      setFocusedField({ type: 'destination' });
                    } else if (focusedField.index > idx) {
                      setFocusedField({ type: 'stop', index: focusedField.index - 1 });
                    }
                  }}
                  hitSlop={8}
                  accessibilityLabel={`Remove stop ${idx + 1}`}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                </Pressable>
              </View>
            ))}

            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    focusedField.type === 'destination' ? colors.accentDark : colors.borderStrong,
                  borderWidth: focusedField.type === 'destination' ? 1.5 : 1,
                },
              ]}
            >
              <Ionicons name="location" size={18} color={colors.error} />
              <TextInput maxLength={120} autoCorrect={false}
                value={draft.destination.label}
                onChangeText={(txt) =>
                  dispatch(
                    setDestination({
                      label: txt,
                      lat: null,
                      lng: null,
                      placeId: null,
                      isManual: true,
                    }),
                  )
                }
                onFocus={() => setFocusedField({ type: 'destination' })}
                placeholder="Choose your destination"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.textPrimary }]}
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              {draft.destination.label.length > 0 ? (
                <Pressable
                  onPress={() =>
                    dispatch(
                      setDestination({
                        label: '',
                        address: '',
                        placeId: null,
                        lat: null,
                        lng: null,
                        isManual: true,
                      }),
                    )
                  }
                  hitSlop={8}
                  accessibilityLabel="Clear destination"
                >
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {draft.stops.length < MAX_ROUTE_STOPS ? (
              <Pressable
                onPress={() => {
                  const newIndex = draft.stops.length;
                  dispatch(addStop(undefined));
                  setFocusedField({ type: 'stop', index: newIndex });
                }}
                style={({ pressed }) => [styles.addStopBtn, pressed && { opacity: 0.75 }]}
              >
                <Ionicons name="add-circle-outline" size={18} color={colors.accentDark} />
                <Text style={[styles.addStopText, { color: colors.accentDark }]}>
                  Add stop ({draft.stops.length}/{MAX_ROUTE_STOPS})
                </Text>
              </Pressable>
            ) : null}
          </View>

          {searchLoading ? (
            <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <ActivityIndicator size="small" color={colors.accentDark} />
              <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                Searching places…
              </Text>
            </View>
          ) : searchError ? (
            <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.error }]}>
              <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
              <Text style={[styles.statusText, { color: colors.textPrimary }]}>{searchError}</Text>
            </View>
          ) : suggestions.length > 0 ? (
            <View style={[styles.suggestionsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {suggestions.map((item, idx) => (
                <Pressable
                  key={item.placeId}
                  onPress={() => void handleSelectSuggestion(item)}
                  style={({ pressed }) => [
                    styles.suggestionRow,
                    idx < suggestions.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.border,
                    },
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSunken }]}>
                    <Ionicons name="location-outline" size={18} color={colors.accentDark} />
                  </View>
                  <View style={styles.suggestionBody}>
                    <Text style={[styles.savedTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={[styles.savedSub, { color: colors.textSecondary }]} numberOfLines={2}>
                      {item.address || item.subtitle}
                    </Text>
                  </View>
                  {typeof item.distanceMeters === 'number' ? (
                    <Text style={[styles.distText, { color: colors.textMuted }]}>
                      {formatDistanceKm(item.distanceMeters)}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : hasSearched && activeQueryText.trim().length >= 2 ? (
            <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                No places found. Add a city or postcode, or choose a point on the map.
              </Text>
            </View>
          ) : null}

          {activePlace?.lat != null && activePlace.lng != null && (
            <View>
              <InteractiveMap
                style={{ height: 164, borderRadius: radii.card, overflow: 'hidden' }}
                center={{ lat: activePlace.lat, lng: activePlace.lng }}
                {...(focusedField.type === 'pickup'
                  ? { pickup: { lat: activePlace.lat, lng: activePlace.lng } }
                  : { destination: { lat: activePlace.lat, lng: activePlace.lng } })}
                scrollEnabled={false}
                onMapPress={openMapPicker}
              />
              <Text style={[styles.savedSub, { color: colors.textSecondary }]} numberOfLines={2}>
                {activePlace.address || activePlace.label}
              </Text>
            </View>
          )}

          <Pressable
            onPress={openMapPicker}
            style={({ pressed }) => [
              styles.mapActionRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.75 },
            ]}
          >
            <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSunken }]}>
              <Ionicons name="map-outline" size={20} color={colors.textSecondary} />
            </View>
            <Text style={[styles.mapActionText, { color: colors.textSecondary }]}>
              {activePlace?.lat != null ? 'Adjust pin on map' : 'Choose on map'}
            </Text>
          </Pressable>

          <View style={styles.savedSection}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Saved Place</Text>
              <Pressable onPress={() => router.push('/(customer)/saved-locations' as Href)} hitSlop={8}>
                <Text style={[styles.manageLink, { color: colors.accentDark }]}>Manage</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(customer)/add-address',
                  params: { defaultCategory: 'home' },
                } as Href)
              }
              style={({ pressed }) => [
                styles.savedRow,
                { borderBottomColor: colors.border },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSunken }]}>
                <Ionicons name="home-outline" size={20} color={colors.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.savedTitle, { color: colors.textPrimary }]}>Add Home</Text>
                <Text style={[styles.savedSub, { color: colors.textMuted }]}>
                  Saved places API pending
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(customer)/add-address',
                  params: { defaultCategory: 'work' },
                } as Href)
              }
              style={({ pressed }) => [
                styles.savedRow,
                { borderBottomColor: colors.border },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSunken }]}>
                <Ionicons name="briefcase-outline" size={20} color={colors.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.savedTitle, { color: colors.textPrimary }]}>Add Work</Text>
                <Text style={[styles.savedSub, { color: colors.textMuted }]}>
                  Saved places API pending
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        </ScrollView>

        <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <CustomButton
            label="Continue"
            onPress={() => {
              if (!canContinue) {
                openInfo(
                  'Confirm Locations',
                  'Select a pickup, a destination and each entered stop from suggestions or on the map.',
                );
                return;
              }
              router.navigate('/(customer)/choose-ride' as Href);
            }}
          />
        </View>

        <AvailabilitySheet
          visible={Boolean(sheet)}
          title={sheet?.title ?? ''}
          message={sheet?.message ?? ''}
          onClose={() => setSheet(null)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: spacing.xl, gap: spacing.lg },
  inputsWrap: {
    position: 'relative',
    gap: spacing.md,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    minHeight: 50,
    gap: spacing.md,
  },
  pickupRing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 4,
    marginLeft: 2,
  },
  stopBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  addStopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  addStopText: {
    ...typography.caption,
    fontWeight: '700',
  },
  input: { flex: 1, ...typography.body, paddingVertical: spacing.sm },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  statusText: {
    flex: 1,
    ...typography.caption,
  },
  suggestionsCard: {
    borderRadius: radii.control,
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  suggestionBody: {
    flex: 1,
    gap: 2,
  },
  distText: {
    ...typography.caption,
    fontWeight: '600',
  },
  mapActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionIcon: { width: 40, height: 40, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  mapActionText: { ...typography.bodyMedium },
  savedSection: { gap: spacing.xs },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  sectionTitle: { ...typography.sectionHeading },
  manageLink: { ...typography.meta, fontWeight: '600' },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  savedTitle: { ...typography.cardTitle },
  savedSub: { ...typography.caption },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
