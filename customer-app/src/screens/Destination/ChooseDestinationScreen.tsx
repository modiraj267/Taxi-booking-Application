import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AvailabilitySheet } from '../../components/AvailabilitySheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomHeader } from '../../components/CustomHeader';
import { appConfig } from '../../config/env';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useUserLocation } from '../../hooks/useUserLocation';
import {
  useAutocompleteQuery,
  useLazyReverseGeocodeQuery,
  type PlaceSuggestion,
} from '../../services/api/mapsApi';
import { useAppDispatch, useAppSelector } from '../../store';
import { setDestination, setPickup } from '../../store/slices/bookingDraftSlice';
import { radii, spacing, typography } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import { formatDistanceLabel } from '../../utils/geo';

export function ChooseDestinationScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useAppTheme();
  const draft = useAppSelector((s) => s.bookingDraft);
  const { coords: gpsCoords, refresh: refreshGps } = useUserLocation(false);
  const [reverseGeocode] = useLazyReverseGeocodeQuery();

  const [focusedField, setFocusedField] = useState<'pickup' | 'destination'>('destination');
  const [locatingCurrent, setLocatingCurrent] = useState(false);
  const [sheet, setSheet] = useState<{ title: string; message: string } | null>(null);

  const activeQuery =
    focusedField === 'pickup' ? draft.pickup.label : draft.destination.label;
  const debouncedQuery = useDebouncedValue(activeQuery.trim(), 350);

  const biasLat = draft.pickup.lat ?? gpsCoords?.lat ?? appConfig.defaultLocation.lat;
  const biasLng = draft.pickup.lng ?? gpsCoords?.lng ?? appConfig.defaultLocation.lng;

  const {
    data: suggestionsData,
    isFetching: searching,
    isError: searchError,
  } = useAutocompleteQuery(
    { q: debouncedQuery, lat: biasLat, lng: biasLng, limit: 6 },
    { skip: debouncedQuery.length < 3 },
  );

  const suggestions = debouncedQuery.length >= 3 ? (suggestionsData?.items ?? []) : [];

  const handleSelectSuggestion = (item: PlaceSuggestion) => {
    Keyboard.dismiss();
    const payload = {
      label: item.title,
      address: item.address,
      city: item.city,
      placeId: item.placeId,
      lat: item.lat,
      lng: item.lng,
    };
    if (focusedField === 'pickup') {
      dispatch(setPickup(payload));
      if (!draft.destination.label.trim()) {
        setFocusedField('destination');
      }
    } else {
      dispatch(setDestination(payload));
    }
  };

  const handleUseCurrentLocation = async () => {
    setLocatingCurrent(true);
    try {
      const pos = await refreshGps();
      if (!pos) {
        setSheet({
          title: 'Location Unavailable',
          message: 'Please allow location permission and enable GPS, or choose your spot on the map.',
        });
        return;
      }
      const res = await reverseGeocode({ lat: pos.lat, lng: pos.lng }).unwrap();
      dispatch(
        setPickup({
          label: res.shortName || 'Current Location',
          address: res.address,
          city: res.city,
          lat: pos.lat,
          lng: pos.lng,
        }),
      );
      setFocusedField('destination');
    } catch {
      const fallback = gpsCoords;
      if (fallback) {
        dispatch(
          setPickup({
            label: 'Current Location',
            address: `${fallback.lat.toFixed(5)}, ${fallback.lng.toFixed(5)}`,
            lat: fallback.lat,
            lng: fallback.lng,
          }),
        );
      } else {
        setSheet({
          title: 'Address Lookup Failed',
          message: 'Could not resolve your street address. Please retry or pick on the map.',
        });
      }
    } finally {
      setLocatingCurrent(false);
    }
  };

  const canContinue =
    draft.pickup.lat !== null &&
    draft.pickup.lng !== null &&
    draft.destination.lat !== null &&
    draft.destination.lng !== null;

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
                    focusedField === 'pickup' ? colors.accentDark : colors.borderStrong,
                  borderWidth: focusedField === 'pickup' ? 1.5 : 1,
                },
              ]}
            >
              <View style={[styles.pickupRing, { borderColor: colors.accentDark }]} />
              <TextInput
                value={draft.pickup.label}
                onChangeText={(txt) =>
                  dispatch(setPickup({ label: txt, lat: null, lng: null, placeId: undefined }))
                }
                onFocus={() => setFocusedField('pickup')}
                placeholder="Choose pick up point"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.textPrimary }]}
                returnKeyType="next"
              />
              {draft.pickup.label.length > 0 ? (
                <Pressable
                  onPress={() => dispatch(setPickup({ label: '', lat: null, lng: null, placeId: undefined }))}
                  hitSlop={8}
                  accessibilityLabel="Clear pickup"
                >
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.connectorLine, { borderColor: colors.textMuted }]} />

            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    focusedField === 'destination' ? colors.accentDark : colors.borderStrong,
                  borderWidth: focusedField === 'destination' ? 1.5 : 1,
                },
              ]}
            >
              <Ionicons name="location" size={18} color={colors.error} />
              <TextInput
                value={draft.destination.label}
                onChangeText={(txt) =>
                  dispatch(setDestination({ label: txt, lat: null, lng: null, placeId: undefined }))
                }
                onFocus={() => setFocusedField('destination')}
                placeholder="Choose your destination"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.textPrimary }]}
                returnKeyType="search"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              {draft.destination.label.length > 0 ? (
                <Pressable
                  onPress={() =>
                    dispatch(setDestination({ label: '', lat: null, lng: null, placeId: undefined }))
                  }
                  hitSlop={8}
                  accessibilityLabel="Clear destination"
                >
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Live Autocomplete Suggestions */}
          {debouncedQuery.length >= 3 ? (
            <View
              style={[
                styles.suggestionsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {searching ? (
                <View style={styles.stateRow}>
                  <ActivityIndicator size="small" color={colors.accentDark} />
                  <Text style={[styles.stateText, { color: colors.textSecondary }]}>
                    Searching places…
                  </Text>
                </View>
              ) : searchError ? (
                <View style={styles.stateRow}>
                  <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
                  <Text style={[styles.stateText, { color: colors.error }]}>
                    Unable to search right now. Check connection or pick on map.
                  </Text>
                </View>
              ) : suggestions.length === 0 ? (
                <View style={styles.stateRow}>
                  <Ionicons name="search-outline" size={18} color={colors.textMuted} />
                  <Text style={[styles.stateText, { color: colors.textSecondary }]}>
                    No matches found for &ldquo;{debouncedQuery}&rdquo;.
                  </Text>
                </View>
              ) : (
                suggestions.map((item, idx) => (
                  <Pressable
                    key={item.placeId}
                    onPress={() => handleSelectSuggestion(item)}
                    style={({ pressed }) => [
                      styles.suggestionRow,
                      idx < suggestions.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.border,
                      },
                      pressed && { opacity: 0.72 },
                    ]}
                  >
                    <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSunken }]}>
                      <Ionicons name="location-outline" size={18} color={colors.accentDark} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.savedTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={[styles.savedSub, { color: colors.textSecondary }]} numberOfLines={1}>
                        {item.subtitle}
                      </Text>
                    </View>
                    {item.distanceMeters !== null ? (
                      <Text style={[styles.distanceTag, { color: colors.textMuted }]}>
                        {formatDistanceLabel(item.distanceMeters)}
                      </Text>
                    ) : null}
                  </Pressable>
                ))
              )}
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleUseCurrentLocation()}
            disabled={locatingCurrent}
            style={({ pressed }) => [
              styles.mapActionRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.75 },
            ]}
          >
            <View style={[styles.actionIcon, { backgroundColor: colors.accentSoft }]}>
              {locatingCurrent ? (
                <ActivityIndicator size="small" color={colors.accentDark} />
              ) : (
                <Ionicons name="locate" size={20} color={colors.accentDark} />
              )}
            </View>
            <Text style={[styles.mapActionText, { color: colors.accentDark, fontWeight: '600' }]}>
              Use current location for pickup
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(customer)/confirm-spot',
                params: { stage: focusedField === 'pickup' ? 'confirm_pickup' : 'confirm_drop' },
              } as Href)
            }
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
              Set Location on map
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
                setSheet({
                  title: 'Select Both Locations',
                  message:
                    'Please select a valid pickup and destination from the search suggestions, or set them on the map.',
                });
                return;
              }
              router.push('/(customer)/choose-ride' as Href);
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
  connectorLine: {
    position: 'absolute',
    left: 20,
    top: 46,
    height: 20,
    borderLeftWidth: 1.5,
    borderStyle: 'dashed',
    zIndex: 2,
  },
  input: { flex: 1, ...typography.body, paddingVertical: spacing.sm },
  suggestionsCard: {
    borderRadius: radii.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  stateText: {
    flex: 1,
    ...typography.caption,
  },
  distanceTag: {
    fontSize: 11,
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
