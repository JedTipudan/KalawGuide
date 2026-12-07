import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { Typography } from '../../constants/tokens';
import { LiveMap } from '../../components/map/LiveMap';
import { useLiveLocation } from '../../features/map/useLiveLocation';
import { MAP_FILTERS, MapGroup, MapPlace, filterPlaces, loadMapPlaces } from '../../features/map/mapPlaces';

export default function MapScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [filter, setFilter] = useState<MapGroup | 'all'>('all');
  const markers = useMemo(() => filterPlaces(places, filter), [places, filter]);
  const { coords, status, retry } = useLiveLocation();
  const base = Platform.OS === 'web' ? '/(web)' : '/(tourist)';

  useEffect(() => {
    loadMapPlaces().then(setPlaces).catch(() => setPlaces([]));
  }, []);

  function openPlace(id: string) {
    const p = places.find(x => x.id === id);
    if (!p) return;
    router.push(`${base}/${p.kind === 'business' ? 'business' : 'destination'}/${id}` as any);
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: places.length };
    for (const p of places) c[p.group] = (c[p.group] ?? 0) + 1;
    return c;
  }, [places]);

  const statusText =
    status === 'live' ? '● Live location on'
    : status === 'denied' ? 'Location permission is off — tap to retry'
    : status === 'unavailable' ? 'Location unavailable — tap to retry'
    : 'Finding your location…';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colors.background }]}>
      {Platform.OS !== 'web' && (
        <View style={[styles.navBar, { backgroundColor: colors.surface }]}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tourist)/(tabs)/home' as any))}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={[styles.navTitle, { color: colors.primary }]}>‹ Map</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Filter: tourist spots, places to stay, food, tours, transport */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.filterBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
        contentContainerStyle={styles.filters}
      >
        {MAP_FILTERS.filter(f => f.id === 'all' || counts[f.id]).map(f => {
          const on = filter === f.id;
          return (
            <TouchableOpacity
              key={f.id}
              onPress={() => setFilter(f.id)}
              style={[styles.chip, { borderColor: on ? f.color : colors.border, backgroundColor: on ? f.color : colors.surface }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Show ${f.label}, ${counts[f.id] ?? 0} places`}
            >
              <Text style={[styles.chipText, { color: on ? '#FFFFFF' : colors.text }]}>
                {f.icon} {f.label} · {counts[f.id] ?? 0}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.mapArea}>
        <LiveMap
          style={StyleSheet.absoluteFill}
          markers={markers}
          user={coords}
          onRequestLocate={retry}
          onOpenMarker={openPlace}
        />
        <TouchableOpacity
          onPress={status === 'live' ? undefined : retry}
          activeOpacity={status === 'live' ? 1 : 0.7}
          style={[styles.statusPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text style={[styles.statusText, { color: status === 'live' ? colors.success : colors.muted }]}>{statusText}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  navBar: { paddingHorizontal: 20, paddingVertical: 18 },
  navTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 22, fontWeight: Typography.weight.bold },
  mapArea: { flex: 1, minHeight: 360 },
  filterBar: { flexGrow: 0, borderBottomWidth: 1 },
  filters: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
  chipText: { fontFamily: Typography.fontFamilyBody, fontSize: 13, fontWeight: Typography.weight.semiBold },
  // Bottom-left, so it never covers the map's zoom buttons (top-left).
  statusPill: {
    position: 'absolute', bottom: 28, left: 12, right: 64, alignSelf: 'flex-start',
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
  },
  statusText: { fontFamily: Typography.fontFamilyBody, fontSize: 12, fontWeight: Typography.weight.semiBold },
});
