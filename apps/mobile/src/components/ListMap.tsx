// Map view for a list's location-bearing items (project H9). Pins each item at
// its lat/lng; a pin callout shows the title + a "View details" affordance;
// tapping opens item detail. The native `react-native-maps` import is isolated to
// this file (RNTL mocks it in jest.setup; live render is the manual M-map-device
// check on an EAS dev build — B-eas-dev-build).

import type { RankingItemView } from '@legible/types';
import { tokens } from '@legible/ui';
import { Pressable, Text, View } from 'react-native';
import MapView, { Callout, Marker } from 'react-native-maps';

/** Map enables only when ≥ 2 items have resolvable lat/lng (project H8). */
export const MAP_MIN_GEO_ITEMS = 2;

export interface MapItem {
  itemId: string;
  title: string;
  imageUrl?: string;
  locationLat: number;
  locationLng: number;
}

/** The list's location-bearing items as map pins (drops items without lat/lng). */
export function geoItems(items: RankingItemView[]): MapItem[] {
  const out: MapItem[] = [];
  for (const i of items) {
    if (i.locationLat == null || i.locationLng == null) continue;
    out.push({
      itemId: i.itemId,
      title: i.title,
      ...(i.imageUrl ? { imageUrl: i.imageUrl } : {}),
      locationLat: i.locationLat,
      locationLng: i.locationLng,
    });
  }
  return out;
}

/** Pure H8 gate: the List·Map toggle shows Map only at ≥ 2 geo items. */
export function mapEnabled(items: RankingItemView[]): boolean {
  return geoItems(items).length >= MAP_MIN_GEO_ITEMS;
}

export function ListMap({
  items,
  onSelectItem,
}: {
  items: MapItem[];
  onSelectItem: (itemId: string) => void;
}): React.JSX.Element {
  // Center on the pins' mean (MVP — no fitToCoordinates animation).
  const n = Math.max(items.length, 1);
  const latitude = items.reduce((s, i) => s + i.locationLat, 0) / n;
  const longitude = items.reduce((s, i) => s + i.locationLng, 0) / n;
  return (
    <View
      testID="list-map"
      style={{ minHeight: 300, borderRadius: tokens.radius.md, overflow: 'hidden' }}
    >
      <MapView
        testID="map-view"
        style={{ minHeight: 300, flex: 1 }}
        initialRegion={{ latitude, longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 }}
      >
        {items.map((it) => (
          <Marker
            key={it.itemId}
            testID={`map-pin-${it.itemId}`}
            coordinate={{ latitude: it.locationLat, longitude: it.locationLng }}
            title={it.title}
          >
            <Callout testID={`map-callout-${it.itemId}`} onPress={() => onSelectItem(it.itemId)}>
              <Pressable
                accessibilityRole="button"
                onPress={() => onSelectItem(it.itemId)}
                style={{ padding: tokens.spacing.xs, gap: 2 }}
              >
                <Text style={{ color: tokens.color.text, fontWeight: tokens.fontWeight.semibold }}>
                  {it.title}
                </Text>
                <Text style={{ color: tokens.color.accent, fontSize: tokens.fontSize.xs }}>
                  View details
                </Text>
              </Pressable>
            </Callout>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}
