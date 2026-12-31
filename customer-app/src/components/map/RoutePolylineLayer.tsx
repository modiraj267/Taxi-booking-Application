import { Marker, Polyline } from 'react-native-maps';
import { useAppTheme } from '../../theme/ThemeContext';
import { decodePolyline, type LatLng } from '../../utils/geo';

export function RoutePolylineLayer({
  polyline,
  pickup,
  drop,
  pickupTitle = 'Pickup',
  dropTitle = 'Drop',
}: {
  polyline?: string | null;
  pickup?: LatLng | null;
  drop?: LatLng | null;
  pickupTitle?: string;
  dropTitle?: string;
}) {
  const { colors } = useAppTheme();
  const decoded = polyline ? decodePolyline(polyline) : [];
  const fallbackCoords =
    decoded.length < 2 && pickup && drop
      ? [
          { latitude: pickup.lat, longitude: pickup.lng },
          { latitude: drop.lat, longitude: drop.lng },
        ]
      : [];

  const lineCoords = decoded.length >= 2 ? decoded : fallbackCoords;

  return (
    <>
      {lineCoords.length >= 2 ? (
        <Polyline
          coordinates={lineCoords}
          strokeColor={colors.accentDark}
          strokeWidth={4}
          lineCap="round"
          lineJoin="round"
        />
      ) : null}

      {pickup ? (
        <Marker
          coordinate={{ latitude: pickup.lat, longitude: pickup.lng }}
          title={pickupTitle}
          pinColor={colors.accentDark}
        />
      ) : null}

      {drop ? (
        <Marker
          coordinate={{ latitude: drop.lat, longitude: drop.lng }}
          title={dropTitle}
          pinColor={colors.error}
        />
      ) : null}
    </>
  );
}
