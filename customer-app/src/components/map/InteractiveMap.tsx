import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type RefAttributes } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
  reload: () => void;
}

// react-native-webview@14.0.1 declares `WebView<P = undefined>` with `WebViewProps & P`,
// which resolves to `never` under TypeScript 6; bind props explicitly.
const MapWebView = WebView as unknown as ComponentType<WebViewProps & RefAttributes<WebViewHandle>>;
import { radii, shadows, spacing } from '../../theme';
import { useAppTheme } from '../../theme/ThemeContext';
import type { LatLng } from '../../utils/maps';

export interface MapMarkerPoint {
  lat: number;
  lng: number;
  label?: string;
}

export interface InteractiveMapProps {
  center: LatLng;
  zoom?: number;
  currentLocation?: LatLng | null;
  pickup?: MapMarkerPoint | null;
  destination?: MapMarkerPoint | null;
  stops?: MapMarkerPoint[];
  routeCoordinates?: LatLng[];
  fitBoundsPaddingBottom?: number;
  fixedCenterPin?: 'pickup' | 'drop' | null;
  scrollEnabled?: boolean;
  onMapMoveStart?: () => void;
  onMapMoveEnd?: (coord: LatLng) => void;
  showLocationControl?: boolean;
  locating?: boolean;
  onRecenter?: () => void;
  onMapPress?: () => void;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
}

function buildMapLibreHtml(isDark: boolean, accentColor: string, initial: LatLng, zoom: number): string {
  const tileUrl = isDark
    ? 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'
    : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const bg = isDark ? '#181A1F' : '#ECEEF1';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${bg}; overflow: hidden; }
    .maplibregl-ctrl-attrib { display: none !important; }
    .marker-dot { width: 18px; height: 18px; border-radius: 999px; border: 3px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.35); }
    .marker-current {
      width: 16px; height: 16px; border-radius: 50%; background: #2476f3;
      border: 3px solid white; box-shadow: 0 1px 5px #163c7755; z-index: 3; pointer-events: none;
    }
    .marker-current::before, .marker-current::after {
      content: ''; position: absolute; inset: -13px; border-radius: 50%; background: #2476f329;
    }
    .marker-current::after { animation: gpsPulse 2.4s ease-out infinite; background: #2476f355; }
    .marker-current.refreshing::after { animation-duration: 1.1s; }
    @keyframes gpsPulse { from { transform: scale(.45); opacity: 1; } to { transform: scale(1.65); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .marker-current::after { animation: none; } }
    .marker-pickup { background: ${accentColor}; }
    .marker-drop { background: #CE4243; }
    .marker-stop { width: 22px; height: 22px; border-radius: 999px; background: #1F2937; color: #fff; font: 700 11px/22px sans-serif; text-align: center; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.35); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <script>
    (function () {
      function post(msg) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(msg));
        }
      }
      if (!window.maplibregl) {
        post({ type: 'error', message: 'Map tiles could not be loaded offline.' });
        return;
      }

      var map = new maplibregl.Map({
        container: 'map',
        attributionControl: false,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['${tileUrl}'],
              tileSize: 256,
              maxzoom: 19
            }
          },
          layers: [{ id: 'osm-tiles', type: 'raster', source: 'osm' }]
        },
        center: [${initial.lng}, ${initial.lat}],
        zoom: ${zoom}
      });

      var markers = [];
      var ready = false;
      var lastCameraKey = '';
      var lastBoundsKey = '';

      var gpsMarker = null;
      var gpsFrame = 0;
      var gpsTarget = '';
      var lastRecenter = 0;
      var awaitingFix = false;
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      function updatePosition(point, locating) {
        if (!point) {
          cancelAnimationFrame(gpsFrame);
          if (gpsMarker) gpsMarker.remove();
          gpsMarker = null;
          gpsTarget = '';
          return;
        }
        var key = point.lat + ',' + point.lng;
        if (!gpsMarker) {
          var dot = document.createElement('div');
          dot.className = 'marker-current';
          gpsMarker = new maplibregl.Marker({ element: dot })
            .setLngLat([point.lng, point.lat]).addTo(map);
          gpsTarget = key;
        }
        gpsMarker.getElement().classList.toggle('refreshing', !!locating);
        if (key === gpsTarget) return;
        gpsTarget = key;
        cancelAnimationFrame(gpsFrame);
        var from = gpsMarker.getLngLat();
        // A large jump is a new fix, not a path travelled across the city.
        if (reduceMotion || from.distanceTo(new maplibregl.LngLat(point.lng, point.lat)) > 500) {
          gpsMarker.setLngLat([point.lng, point.lat]);
          return;
        }
        var start = performance.now();
        function step(now) {
          var t = Math.min(1, Math.max(0, (now - start) / 800));
          var progress = t * t * (3 - 2 * t);
          gpsMarker.setLngLat([from.lng + (point.lng - from.lng) * progress,
            from.lat + (point.lat - from.lat) * progress]);
          if (t < 1) gpsFrame = requestAnimationFrame(step);
        }
        gpsFrame = requestAnimationFrame(step);
      }

      function clearMarkers() {
        for (var i = 0; i < markers.length; i++) markers[i].remove();
        markers = [];
      }

      function addMarker(lng, lat, className, text) {
        var el = document.createElement('div');
        el.className = className;
        if (text) el.textContent = text;
        var m = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([lng, lat])
          .addTo(map);
        markers.push(m);
      }

      map.on('load', function () {
        ready = true;
        map.addSource('route', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        });
        map.addLayer({
          id: 'route-casing',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': 7, 'line-opacity': 0.85 }
        });
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '${accentColor}', 'line-width': 4.5 }
        });
        post({ type: 'ready' });
      });

      map.on('error', function (e) {
        if (e && e.error && String(e.error.message || '').toLowerCase().includes('failed to fetch')) {
          post({ type: 'tile_error' });
        }
      });

      // Resizing the WebView can fire move events with an unchanged center.
      // Only invalidate a pin once its coordinates actually change.
      function centerPoint() {
        var c = map.getCenter();
        return { lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)) };
      }
      var settledCenter = centerPoint();
      var pinMoving = false;
      map.on('move', function () {
        if (pinMoving) return;
        var c = centerPoint();
        if (c.lat === settledCenter.lat && c.lng === settledCenter.lng) return;
        pinMoving = true;
        post({ type: 'movestart' });
      });

      map.on('moveend', function () {
        var c = centerPoint();
        if (!pinMoving && c.lat === settledCenter.lat && c.lng === settledCenter.lng) return;
        settledCenter = c;
        pinMoving = false;
        post({ type: 'moveend', lat: c.lat, lng: c.lng });
      });

      map.on('click', function () {
        post({ type: 'press' });
      });

      function applyPayload(payload) {
        if (!ready || !payload) return;
        if (payload.scrollEnabled === false) {
          map.dragPan.disable();
          map.scrollZoom.disable();
          map.doubleClickZoom.disable();
          map.touchZoomRotate.disable();
        } else {
          map.dragPan.enable();
          map.scrollZoom.enable();
          map.doubleClickZoom.enable();
          map.touchZoomRotate.enable();
        }

        clearMarkers();
        updatePosition(payload.currentLocation, payload.locating);
        if (payload.pickup) {
          addMarker(payload.pickup.lng, payload.pickup.lat, 'marker-dot marker-pickup');
        }
        if (Array.isArray(payload.stops)) {
          payload.stops.forEach(function (st, idx) {
            addMarker(st.lng, st.lat, 'marker-stop', String(idx + 1));
          });
        }
        if (payload.destination) {
          addMarker(payload.destination.lng, payload.destination.lat, 'marker-dot marker-drop');
        }

        var routeCoords = Array.isArray(payload.routeCoordinates) ? payload.routeCoordinates : [];
        var src = map.getSource('route');
        if (src) {
          if (routeCoords.length >= 2) {
            src.setData({
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: routeCoords.map(function (pt) { return [pt.lng, pt.lat]; })
              }
            });
          } else {
            src.setData({ type: 'FeatureCollection', features: [] });
          }
        }

        var boundsPts = [];
        if (routeCoords.length >= 2) {
          boundsPts = routeCoords;
        } else if (payload.pickup && payload.destination) {
          boundsPts = [payload.pickup].concat(payload.stops || []).concat([payload.destination]);
        }

        var tapped = payload.cameraNonce !== lastRecenter;
        lastRecenter = payload.cameraNonce;
        var fresh = awaitingFix && !payload.locating;
        awaitingFix = (tapped || awaitingFix) && payload.locating;
        if ((tapped || fresh) && payload.currentLocation) {
          var target = payload.currentLocation;
          var distance = map.getCenter().distanceTo(new maplibregl.LngLat(target.lng, target.lat));
          if (fresh && !tapped && distance < 1) return;
          map.flyTo({
            center: [target.lng, target.lat], zoom: Math.max(16, payload.zoom || 15),
            duration: reduceMotion ? 0 : distance > 1500 ? 1250 : 800,
            curve: 1.25
          });
          lastCameraKey = payload.center.lat.toFixed(5) + ',' + payload.center.lng.toFixed(5) + ':' + (payload.zoom || 15) + ':' + payload.cameraNonce;
          return;
        }
        if (boundsPts.length >= 2) {
          lastCameraKey = '';
          var boundsKey = boundsPts.length + ':' + boundsPts[0].lat.toFixed(4) + ',' + boundsPts[0].lng.toFixed(4) + ':' + boundsPts[boundsPts.length - 1].lat.toFixed(4) + ',' + boundsPts[boundsPts.length - 1].lng.toFixed(4) + ':' + (payload.fitBoundsPaddingBottom || 40);
          if (boundsKey !== lastBoundsKey) {
            lastBoundsKey = boundsKey;
            var bounds = new maplibregl.LngLatBounds();
            boundsPts.forEach(function (pt) { bounds.extend([pt.lng, pt.lat]); });
            map.fitBounds(bounds, {
              padding: { top: 48, left: 48, right: 48, bottom: payload.fitBoundsPaddingBottom || 48 },
              maxZoom: 16,
              duration: 450
            });
          }
        } else if (payload.center) {
          lastBoundsKey = '';
          var camKey = payload.center.lat.toFixed(5) + ',' + payload.center.lng.toFixed(5) + ':' + (payload.zoom || 15) + ':' + (payload.cameraNonce || 0);
          if (camKey !== lastCameraKey) {
            lastCameraKey = camKey;
            // A pin update echoes the center reported by moveend. Avoid starting another move.
            var current = map.getCenter();
            if (Math.abs(current.lat - payload.center.lat) < 0.000001 &&
                Math.abs(current.lng - payload.center.lng) < 0.000001) return;
            map.easeTo({
              center: [payload.center.lng, payload.center.lat],
              zoom: payload.zoom || 15,
              duration: reduceMotion ? 0 : 800
            });
          }
        }
      }

      window.__applyMapPayload = applyPayload;
      document.addEventListener('message', function (ev) {
        try { applyPayload(JSON.parse(ev.data)); } catch (e) {}
      });
      window.addEventListener('message', function (ev) {
        try { applyPayload(JSON.parse(ev.data)); } catch (e) {}
      });
    })();
  </script>
</body>
</html>`;
}

export function LocationPulse() {
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.loop(Animated.timing(wave, {
      toValue: 1, duration: 1500, useNativeDriver: true, isInteraction: false,
    }));
    animation.start();
    return () => animation.stop();
  }, [wave]);

  return (
    <View accessible accessibilityLabel="Locating your position" accessibilityRole="progressbar"
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: 76, height: 76, borderRadius: 38,
        backgroundColor: '#2476f3', opacity: wave.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
        transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.6] }) }] }} />
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#2476f3',
        borderWidth: 3, borderColor: 'white', elevation: 3 }} />
    </View>
  );
}

export function InteractiveMap({
  center,
  zoom = 15,
  currentLocation,
  pickup,
  destination,
  stops = [],
  routeCoordinates = [],
  fitBoundsPaddingBottom = 48,
  fixedCenterPin = null,
  scrollEnabled = true,
  onMapMoveStart,
  onMapMoveEnd,
  showLocationControl = false,
  locating = false,
  onRecenter,
  onMapPress,
  loading = false,
  errorMessage = null,
  onRetry,
  style,
}: InteractiveMapProps) {
  const { colors, isDark } = useAppTheme();
  const webViewRef = useRef<WebViewHandle>(null);
  const [mapReady, setMapReady] = useState(false);
  const [webLoadError, setWebLoadError] = useState(false);
  const [cameraNonce, setCameraNonce] = useState(0);

  // Keep the document stable while the camera moves.
  const initial = useRef({ center, zoom }).current;
  const html = useMemo(
    () => buildMapLibreHtml(isDark, colors.accentDark, initial.center, initial.zoom),
    [isDark, colors.accentDark, initial],
  );

  useEffect(() => {
    if (Platform.OS === 'web' || mapReady || webLoadError) return;
    const timer = setTimeout(() => setWebLoadError(true), 15000);
    return () => clearTimeout(timer);
  }, [mapReady, webLoadError]);

  const payload = useMemo(
    () => ({
      center,
      zoom,
      currentLocation,
      pickup,
      destination,
      stops,
      routeCoordinates,
      fitBoundsPaddingBottom,
      scrollEnabled,
      cameraNonce,
      locating,
    }),
    [
      center,
      zoom,
      currentLocation,
      pickup,
      destination,
      stops,
      routeCoordinates,
      fitBoundsPaddingBottom,
      scrollEnabled,
      cameraNonce,
      locating,
    ],
  );

  const syncToWebView = useCallback(() => {
    if (!mapReady || !webViewRef.current) return;
    const serialized = JSON.stringify(payload);
    webViewRef.current.injectJavaScript(
      `window.__applyMapPayload && window.__applyMapPayload(${serialized}); true;`,
    );
  }, [mapReady, payload]);

  useEffect(() => {
    syncToWebView();
  }, [syncToWebView]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        lat?: number;
        lng?: number;
      };
      if (msg.type === 'ready') {
        setMapReady(true);
        setWebLoadError(false);
      } else if (msg.type === 'movestart') {
        onMapMoveStart?.();
      } else if (msg.type === 'moveend' && typeof msg.lat === 'number' && typeof msg.lng === 'number') {
        onMapMoveEnd?.({ lat: msg.lat, lng: msg.lng });
      } else if (msg.type === 'press') {
        onMapPress?.();
      } else if (msg.type === 'error' || msg.type === 'tile_error') {
        setWebLoadError(true);
      }
    } catch {
      // ignore malformed messages
    }
  };

  const handleRecenterPress = () => {
    setCameraNonce((n) => n + 1);
    onRecenter?.();
  };

  const effectiveError =
    errorMessage ?? (webLoadError ? 'Unable to load map tiles. Check your internet connection.' : null);

  return (
    <View style={[styles.container, { backgroundColor: colors.surfaceSunken }, style]}>
      {Platform.OS === 'web' ? (
        <View style={[styles.webFallback, { backgroundColor: colors.surfaceSunken }]}>
          <Ionicons name="map-outline" size={28} color={colors.accentDark} />
          <Text style={[styles.webFallbackText, { color: colors.textSecondary }]}>
            {`${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}`}
          </Text>
        </View>
      ) : (
        <MapWebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html }}
          onLoadStart={() => setMapReady(false)}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          onMessage={handleMessage}
          onError={() => setWebLoadError(true)}
          onHttpError={() => setWebLoadError(true)}
        />
      )}

      {fixedCenterPin ? (
        <View style={styles.centerPinOverlay} pointerEvents="none">
          <View style={styles.pinShadow} />
          <View
            style={[
              styles.pinHead,
              {
                backgroundColor:
                  fixedCenterPin === 'pickup' ? colors.accentDark : colors.error,
              },
            ]}
          >
            <View style={styles.pinDot} />
          </View>
          <View
            style={[
              styles.pinStem,
              {
                backgroundColor:
                  fixedCenterPin === 'pickup' ? colors.accentDark : colors.error,
              },
            ]}
          />
        </View>
      ) : null}

      {loading ? (
        <View style={[styles.statusPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ActivityIndicator size="small" color={colors.accentDark} />
          <Text style={[styles.statusText, { color: colors.textPrimary }]}>Updating map…</Text>
        </View>
      ) : null}

      {effectiveError ? (
        <View style={[styles.errorBanner, { backgroundColor: colors.surface, borderColor: colors.error }]}>
          <Ionicons name="cloud-offline-outline" size={16} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.textPrimary }]} numberOfLines={2}>
            {effectiveError}
          </Text>
          {onRetry || webLoadError ? (
            <Pressable
              onPress={() => {
                if (webLoadError) {
                  setMapReady(false);
                  setWebLoadError(false);
                  webViewRef.current?.reload();
                } else {
                  onRetry?.();
                }
              }}
              style={[styles.retryBtn, { backgroundColor: colors.accentDark }]}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View
        pointerEvents="none"
        style={[
          styles.osmAttribution,
          { backgroundColor: isDark ? 'rgba(24,26,31,0.78)' : 'rgba(255,255,255,0.84)' },
        ]}
      >
        <Text style={[styles.osmText, { color: colors.textSecondary }]}>
          © OpenStreetMap contributors
        </Text>
      </View>

      {onRecenter || (showLocationControl && currentLocation) ? (
        <Pressable
          disabled={locating}
          accessibilityState={{ busy: locating }}
          onPress={handleRecenterPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Recenter map"
          style={({ pressed }) => [
            styles.recenterBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="locate" size={20} color={colors.accentDark} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  webFallbackText: {
    fontSize: 12,
    fontWeight: '600',
  },
  centerPinOverlay: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -16,
    marginTop: -42,
    width: 32,
    height: 44,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  pinHead: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    ...shadows.card,
  },
  pinDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  pinStem: {
    width: 3,
    height: 12,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  pinShadow: {
    position: 'absolute',
    bottom: -2,
    width: 10,
    height: 4,
    borderRadius: 5,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  statusPill: {
    position: 'absolute',
    top: spacing.sm,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    ...shadows.card,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  errorBanner: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 1,
    ...shadows.card,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  retryBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.sm,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  osmAttribution: {
    position: 'absolute',
    left: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  osmText: {
    fontSize: 10,
    fontWeight: '500',
  },
  recenterBtn: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
});
