import { useAndroidBack } from '../../navigation/useAndroidBack';
import { Ionicons } from '@expo/vector-icons';
import { useDeviceLocation } from '../../services/useDeviceLocation';
import { useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { InteractiveMap, LocationPulse } from '../../components/map/InteractiveMap';
import { mapsApi, useComputeRouteMutation, type RouteCoordinate, useLazyReverseGeocodeQuery } from '../../services/api/mapsApi';
import { colors, radii, spacing, typography } from '../../theme';
import { decodePolyline, formatDistanceKm, formatDurationMin } from '../../utils/maps';

type Destination = RouteCoordinate & { title: string; address: string };

export function DriverMap({ visible, livePosition }: { visible: boolean; livePosition?: RouteCoordinate }) {
  const { gps, loading: locating, message, retry, action } = useDeviceLocation();
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const [place, setPlace] = useState<Destination>();
  const [picker, setPicker] = useState<RouteCoordinate>();
  const center = place ?? gps ?? livePosition;
  const [route, trip] = useComputeRouteMutation();
  const [retryRoute, setRetryRoute] = useState(0);
  const pending = term !== query.trim();
  const search = mapsApi.useAutocompletePlacesQuery(
    { q: term, ...gps, limit: 10 },
    { skip: !visible || pending || term.length < 2 || !!place },
  );

  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query]);


  useEffect(() => {
    if (!gps || !place) return;
    const request = route({ origin: gps, destination: { lat: place.lat, lng: place.lng } });
    return () => request.abort();
  }, [gps, place, route, retryRoute]);

  function edit(value: string) {
    setPlace(undefined);
    trip.reset();
    setQuery(value);
  }

  useAndroidBack(() => {
    if (!visible) return false;
    if (picker) setPicker(undefined);
    else if (query || place) edit('');
    else return false;
    return true;
  });

  if (picker) {
    return <PinPicker initial={picker} gps={livePosition ?? gps} cancel={() => setPicker(undefined)}
      confirm={destination => {
        trip.reset();
        setPlace(destination);
        setQuery(destination.title);
        setPicker(undefined);
      }} />;
  }

  const items = search.currentData?.items ?? [];
  const preview = trip.data;
  return (
    <View style={styles.root}>
      <View style={styles.field}>
        <Ionicons name="search" size={21} color={colors.textPrimary} />
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={edit}
          accessibilityLabel="Find a place"
          placeholder="Search a landmark, address or city"
          placeholderTextColor={colors.textSecondary}
          maxLength={120}
          selectTextOnFocus
          autoCorrect={false}
        />
        {!!query && (
          <Pressable onPress={() => edit('')} accessibilityLabel="Clear search" hitSlop={10}>
            <Ionicons name="close-circle" size={22} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>
      {!place && query.trim().length >= 2 ? (
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {pending || search.isFetching ? <Text style={styles.note}>Searching nearby and worldwide…</Text>
            : search.isError ? (
              <Pressable onPress={() => search.refetch()}>
                <Text style={styles.title}>Search unavailable. Tap to retry.</Text>
              </Pressable>
            ) : items.length === 0 ? <Text style={styles.note}>No matches. Try adding a city or postcode.</Text>
            : items.map(item => (
              <Pressable key={item.placeId} style={styles.result} onPress={() => {
                Keyboard.dismiss();
                setPlace(item);
                setQuery(item.title);
              }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.note}>{item.address}</Text>
                </View>
                {item.distanceMeters != null && <Text style={styles.note}>{formatDistanceKm(item.distanceMeters)}</Text>}
              </Pressable>
            ))}
        </ScrollView>
      ) : (
        <>
          {center ? <InteractiveMap
            style={styles.map}
            center={center}
            zoom={15}
            currentLocation={livePosition ?? gps}
            pickup={place ? gps : undefined}
            destination={place}
            routeCoordinates={preview ? decodePolyline(preview.polyline) : []}
            locating={locating}
            onRecenter={retry}
          /> : locating ? <LocationPulse /> : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="location-outline" size={52} color={colors.accentDark} />
              <Text style={styles.note}>Search for a place or use your location</Text>
            </View>
          )}
          <View style={styles.card}>
            {center && (
              <Pressable accessibilityRole="button" style={styles.choose} onPress={() => {
                Keyboard.dismiss();
                setPicker({ lat: center.lat, lng: center.lng });
              }}>
                <Ionicons name="location-outline" size={20} color={colors.textPrimary} />
                <Text style={styles.title}>{place ? 'Adjust pin on map' : 'Choose on map'}</Text>
              </Pressable>
            )}
            <Text style={styles.title} numberOfLines={1}>
              {preview ? formatDurationMin(preview.durationSeconds) + '  ·  ' + formatDistanceKm(preview.distanceMeters)
                : !gps && !locating ? 'Location unavailable'
                : trip.isError ? 'Route unavailable' : place ? 'Calculating route…' : 'Plan a drive'}
            </Text>
            <Text style={styles.note} numberOfLines={2}>
              {message ?? place?.address ?? (gps || locating ? 'Search for a place to preview distance and driving time.' : 'Enable location for directions. You can still search the map.')}
            </Text>
            {!locating && (!gps || trip.isError) && (
              <Pressable onPress={() => {
                if (gps && trip.isError) setRetryRoute(n => n + 1);
                else retry();
              }} hitSlop={8}><Text style={styles.title}>{gps && trip.isError ? 'Retry route' : action}</Text></Pressable>
            )}
          </View>
        </>
      )}
    </View>
  );
}

function PinPicker({ initial, gps, cancel, confirm }: {
  initial: RouteCoordinate;
  gps?: RouteCoordinate;
  cancel: () => void;
  confirm: (destination: Destination) => void;
}) {
  const [lookup] = useLazyReverseGeocodeQuery();
  const [result, setResult] = useState<Destination>();
  const [failed, setFailed] = useState<RouteCoordinate>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef<ReturnType<typeof lookup> | undefined>(undefined);
  const generation = useRef(0);
  const activePoint = useRef<string | undefined>(undefined);
  const lastResult = useRef<Destination | undefined>(undefined);

  function invalidate() {
    activePoint.current = undefined;
    generation.current++;
    clearTimeout(timer.current);
    request.current?.abort();
    request.current = undefined;
  }

  useEffect(() => invalidate, []);

  function moving() {
    invalidate();
    setResult(undefined);
    setFailed(undefined);
  }

  function settled(point: RouteCoordinate, retry = false) {
    const key = point.lat.toFixed(6) + ',' + point.lng.toFixed(6);
    if (!retry && key === activePoint.current) return;
    moving();
    activePoint.current = key;
    const previous = lastResult.current;
    if (!retry && previous && previous.lat.toFixed(6) + ',' + previous.lng.toFixed(6) === key) {
      setResult(previous);
      return;
    }
    const id = generation.current;
    timer.current = setTimeout(async () => {
      if (id !== generation.current) return;
      try {
        const pending = lookup(point);
        request.current = pending;
        const geo = await pending.unwrap();
        if (id !== generation.current) return;
        const address = geo.address || geo.shortName || 'Pinned destination';
        lastResult.current = { ...point, title: geo.shortName || address, address };
        setResult(lastResult.current);
      } catch {
        if (id === generation.current) setFailed(point);
      }
    }, 1500);
  }

  const destination = result ?? (failed && {
    ...failed, title: 'Pinned destination', address: 'Selected map pin',
  });

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <Text style={styles.title}>Move map to set destination</Text>
        <Pressable onPress={cancel} hitSlop={10} accessibilityRole="button">
          <Text style={styles.note}>Cancel</Text>
        </Pressable>
      </View>
      <InteractiveMap style={styles.map} center={initial} currentLocation={gps}
        fixedCenterPin="drop" showLocationControl onMapMoveStart={moving} onMapMoveEnd={settled} />
      <View style={styles.card}>
        <View style={styles.addressSlot}>
        {result ? <Text numberOfLines={2} style={styles.title}>{result.address}</Text>
          : failed ? (
            <Pressable onPress={() => settled(failed, true)} accessibilityRole="button">
              <Text style={styles.title}>Address unavailable. Tap to retry.</Text>
            </Pressable>
          ) : <AddressSkeleton />}
        </View>
        <Pressable accessibilityRole="button" disabled={!destination}
          onPress={() => destination && confirm(destination)}
          style={[styles.choose, !destination && { opacity: 0.45 }]}>
          <Text style={styles.title}>{gps ? 'Preview route' : 'Show on map'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function AddressSkeleton() {
  const opacity = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const animation = Animated.loop(Animated.sequence([1, 0.4].map(toValue =>
      Animated.timing(opacity, { toValue, duration: 650, useNativeDriver: true, isInteraction: false }),
    )));
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel="Finding address"
      style={{ opacity, gap: spacing.sm, paddingVertical: spacing.sm }}>
      <View style={[styles.line, { width: '85%' }]} />
      <View style={[styles.line, { width: '55%' }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  addressSlot: { height: 52, justifyContent: 'center' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  line: { height: 11, borderRadius: 6, backgroundColor: colors.borderStrong },
  choose: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    backgroundColor: colors.accent, minHeight: 46, borderRadius: radii.control, marginVertical: spacing.xs },
  root: { flex: 1, gap: spacing.md },
  field: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, gap: spacing.sm,
    borderRadius: radii.card, backgroundColor: colors.surfaceSunken, minHeight: 52 },
  input: { flex: 1, ...typography.body, color: colors.textPrimary },
  map: { flex: 1, borderRadius: radii.card, overflow: 'hidden' },
  card: { padding: spacing.lg, gap: spacing.xs, backgroundColor: colors.accentSoft, borderRadius: radii.card },
  result: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md,
    borderBottomColor: colors.borderStrong, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { ...typography.heading, color: colors.textPrimary },
  note: { ...typography.meta, color: '#575757' },
});
