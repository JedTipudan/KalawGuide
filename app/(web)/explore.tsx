import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Image, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { WebLayout } from '../../components/web/WebLayout';
import { KalawAssistanceFAB } from '../../components/assistant/KalawAssistanceFAB';
import { getDatabase } from '../../database/migrations/init';
import { generateId, now } from '../../utils/helpers';
import { Typography, Spacing, Radius } from '../../constants/tokens';
import { rw } from '../../utils/responsive';
import { placeImage } from '../../utils/placeImages';
import { feeLabel } from '../../utils/priceLabel';
import {
  ALL_MATI_LOCATION,
  extractCategories,
  extractLocations,
  filterDestinations,
  FilterableDestination,
} from '../../features/explore/exploreFilter';

interface WebDestination extends FilterableDestination {
  coverImageUrl?: string;
  estimatedFee?: number;
  feeVerified: boolean;
}

export default function WebExploreScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; category?: string; location?: string; from?: string }>();
  const fromTrips = params.from === 'trips';

  const [destinations, setDestinations] = useState<WebDestination[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(params.q ?? '');
  const [activeCategory, setActiveCategory] = useState(params.category ?? 'All');
  const [activeLocation, setActiveLocation] = useState(params.location ?? ALL_MATI_LOCATION);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const db = await getDatabase();
        const rows = await db.getAllAsync<{
          id: string; name: string; description: string;
          location: string; cover_image_url: string | null;
          estimated_fee: number | null; fee_verified: number;
          category_name: string | null;
        }>(`
          SELECT d.id, d.name, d.description, d.location, d.cover_image_url,
                 d.estimated_fee, d.fee_verified, c.name as category_name
          FROM destinations d
          LEFT JOIN destination_categories c ON d.category_id = c.id
          WHERE d.is_active = 1
          ORDER BY d.is_featured DESC, d.name ASC
        `);
        if (!active) return;
        setDestinations(rows.map(r => ({
          id: r.id,
          name: r.name,
          description: r.description,
          location: r.location,
          coverImageUrl: r.cover_image_url ?? undefined,
          estimatedFee: r.estimated_fee ?? undefined,
          feeVerified: r.fee_verified === 1,
          categoryName: r.category_name ?? null,
        })));
      } catch {
        // db not ready
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const categories = useMemo(() => extractCategories(destinations), [destinations]);
  const locations = useMemo(() => extractLocations(destinations), [destinations]);

  const filtered = useMemo(
    () =>
      filterDestinations(destinations, {
        search,
        category: activeCategory,
        location: activeLocation,
      }),
    [destinations, search, activeCategory, activeLocation]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    activeCategory !== 'All' ||
    activeLocation !== ALL_MATI_LOCATION;

  function clearFilters() {
    setSearch('');
    setActiveCategory('All');
    setActiveLocation(ALL_MATI_LOCATION);
  }

  async function addToMyTrips(dest: WebDestination) {
    if (!user || addingId) return;
    setAddingId(dest.id);
    try {
      const db = await getDatabase();
      const itinId = generateId();
      const start = new Date();
      const end = new Date(start);
      end.setDate(end.getDate() + 2);
      const ts = now();
      await db.runAsync(
        `INSERT INTO itineraries (id, user_id, title, start_date, end_date, created_at, updated_at, sync_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'local_only')`,
        [itinId, user.id, `Trip to ${dest.name}`, start.toISOString().split('T')[0], end.toISOString().split('T')[0], ts, ts]
      );
      await db.runAsync(
        `INSERT INTO itinerary_items (id, itinerary_id, day_number, time, title, description, destination_id, estimated_cost, sort_order, created_at, updated_at)
         VALUES (?, ?, 1, '09:00', ?, ?, ?, ?, 0, ?, ?)`,
        [generateId(), itinId, `Visit ${dest.name}`, dest.description ?? '', dest.id, dest.estimatedFee ?? 0, ts, ts]
      );
      router.push('/(web)/trips' as any);
    } catch {
      window.alert('Could not create trip.');
    } finally {
      setAddingId(null);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <WebLayout navVariant="tourist" scrollable={true}>
        <View {...rw('card')} style={[styles.workspace, { backgroundColor: colors.background }]}>
          <View style={styles.pageHeaderRow}>
            <View style={styles.pageHeader}>
              <Text style={[styles.pageTitle, { color: colors.text }]}>Explore Destinations</Text>
              <Text style={[styles.pageSub, { color: colors.muted }]}>
                Discover beaches, parks, viewpoints, and cultural sites in Mati City, Davao Oriental
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.mapBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => router.push('/(web)/map' as any)}
              accessibilityRole="button"
            >
              <Text style={[styles.mapBtnText, { color: colors.primary }]}>🗺 Map View</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filterRow}>
            <View style={styles.searchRow}>
              <TextInput
                style={[styles.searchInput, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
                placeholder="Search destinations, locations, or categories..."
                placeholderTextColor={colors.muted}
                value={search}
                onChangeText={setSearch}
              />
              {hasActiveFilters && (
                <TouchableOpacity
                  style={[styles.clearBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                  onPress={clearFilters}
                  accessibilityRole="button"
                >
                  <Text style={[styles.clearBtnText, { color: colors.primary }]}>Clear Filters</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.filterGroup}>
              <Text style={[styles.filterLabel, { color: colors.muted }]}>Category</Text>
              <View style={styles.categories}>
                {categories.map(c => {
                  const selected = activeCategory.toLowerCase() === c.toLowerCase();
                  return (
                    <TouchableOpacity
                      key={c}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: selected ? colors.primary : colors.surface,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => setActiveCategory(c)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <Text style={[styles.catChipText, { color: selected ? colors.onPrimary : colors.text }]}>{c}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {locations.length > 1 && (
              <View style={styles.filterGroup}>
                <Text style={[styles.filterLabel, { color: colors.muted }]}>Mati City Area</Text>
                <View style={styles.categories}>
                  {locations.map(loc => {
                    const selected = activeLocation.toLowerCase() === loc.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={loc}
                        style={[
                          styles.catChip,
                          {
                            backgroundColor: selected ? colors.primary : colors.surface,
                            borderColor: selected ? colors.primary : colors.border,
                          },
                        ]}
                        onPress={() => setActiveLocation(loc)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                      >
                        <Text style={[styles.catChipText, { color: selected ? colors.onPrimary : colors.text }]}>{loc}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </View>

          <Text style={[styles.resultCount, { color: colors.muted }]}>
            {filtered.length} destination{filtered.length !== 1 ? 's' : ''} found
          </Text>

          {fromTrips && (
            <View style={[styles.fromTripsBar, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '40' }]}>
              <Text style={[styles.fromTripsText, { color: colors.primary }]}>📅 Select a destination to add to your trip</Text>
              <TouchableOpacity onPress={() => router.push('/(web)/trips' as any)}>
                <Text style={[styles.fromTripsBack, { color: colors.muted }]}>← Back to My Trips</Text>
              </TouchableOpacity>
            </View>
          )}

          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 40 }} />
          ) : filtered.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No matching destinations</Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                Try another category, location, or search keyword.
              </Text>
              {hasActiveFilters && (
                <TouchableOpacity
                  style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
                  onPress={clearFilters}
                  accessibilityRole="button"
                >
                  <Text style={[styles.emptyBtnText, { color: colors.onPrimary }]}>Reset Filters</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <div className="card-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 } as any}>
              {filtered.map(item => (
                <div key={item.id} style={{ borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface, display: 'flex', flexDirection: 'column' } as any}>
                  {fromTrips ? (
                    <View>
                      <Image source={placeImage(item.name, item.coverImageUrl, item.categoryName ?? undefined)} style={[styles.destImg, { backgroundColor: colors.subtle }]} resizeMode="cover" />
                      <View style={styles.destBody}>
                        {!!item.categoryName && (
                          <Text style={[styles.destCat, { color: colors.accent }]}>{item.categoryName.toUpperCase()}</Text>
                        )}
                        <Text style={[styles.destName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
                        <Text style={[styles.destLoc, { color: colors.muted }]} numberOfLines={1}>📍 {item.location}</Text>
                        <Text style={[styles.destDesc, { color: colors.muted }]} numberOfLines={2}>{item.description || 'A beautiful destination in Davao Oriental.'}</Text>
                        <Text style={[styles.destFee, { color: colors.primary }]}>{feeLabel(item.estimatedFee, item.feeVerified)}</Text>
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={() => router.push(`/(web)/destination/${item.id}` as any)}
                      activeOpacity={0.85}
                    >
                      <Image source={placeImage(item.name, item.coverImageUrl, item.categoryName ?? undefined)} style={[styles.destImg, { backgroundColor: colors.subtle }]} resizeMode="cover" />
                      <View style={styles.destBody}>
                        {!!item.categoryName && (
                          <Text style={[styles.destCat, { color: colors.accent }]}>{item.categoryName.toUpperCase()}</Text>
                        )}
                        <Text style={[styles.destName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
                        <Text style={[styles.destLoc, { color: colors.muted }]} numberOfLines={1}>📍 {item.location}</Text>
                        <Text style={[styles.destDesc, { color: colors.muted }]} numberOfLines={2}>{item.description || 'A beautiful destination in Davao Oriental.'}</Text>
                        <Text style={[styles.destFee, { color: colors.primary }]}>{feeLabel(item.estimatedFee, item.feeVerified)}</Text>
                      </View>
                    </TouchableOpacity>
                  )}
                  {fromTrips && (
                    <TouchableOpacity
                      style={[styles.addTripBtn, { backgroundColor: colors.primary, opacity: addingId === item.id ? 0.7 : 1 }]}
                      onPress={() => addToMyTrips(item)}
                      disabled={!!addingId}
                    >
                      <Text style={[styles.addTripBtnText, { color: colors.onPrimary }]}>
                        {addingId === item.id ? 'Adding...' : '+ Add to My Trips'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </div>
              ))}
            </div>
          )}
        </View>
      </WebLayout>
      <KalawAssistanceFAB />
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { padding: 40, gap: Spacing.xl },
  pageHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: Spacing.md },
  pageHeader: { gap: Spacing.xs, flex: 1 },
  pageTitle: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.h3, fontWeight: Typography.weight.bold },
  pageSub: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.bodyLg },
  mapBtn: { paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, borderRadius: Radius.md, borderWidth: 1 },
  mapBtnText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
  filterRow: { gap: Spacing.md },
  searchRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.sm },
  searchInput: { height: 48, paddingHorizontal: Spacing.base, borderRadius: Radius.md, borderWidth: 1, fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.bodyLg, flex: 1, minWidth: 240, maxWidth: 480 },
  clearBtn: { height: 48, paddingHorizontal: Spacing.base, borderRadius: Radius.md, borderWidth: 1, justifyContent: 'center' },
  clearBtnText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
  filterGroup: { gap: Spacing.xs },
  filterLabel: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.label, fontWeight: Typography.weight.semiBold, textTransform: 'uppercase' },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  catChip: { paddingHorizontal: Spacing.base, paddingVertical: Spacing.xs, borderRadius: Radius.full, borderWidth: 1 },
  catChipText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.medium },
  resultCount: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body },
  destImg: { width: '100%' as any, height: 160 },
  destBody: { padding: Spacing.base, gap: Spacing.xs },
  destCat: { fontFamily: Typography.fontFamilyBody, fontSize: 11, fontWeight: Typography.weight.bold },
  destName: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.bodyLg, fontWeight: Typography.weight.semiBold },
  destLoc: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body },
  destDesc: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, lineHeight: 20 },
  destFee: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.medium },
  fromTripsBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.base, borderRadius: Radius.md, borderWidth: 1 },
  fromTripsText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
  fromTripsBack: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body },
  addTripBtn: { margin: Spacing.base, marginTop: 0, padding: Spacing.sm, borderRadius: Radius.md, alignItems: 'center' },
  addTripBtnText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
  emptyState: { borderRadius: Radius.md, borderWidth: 1, padding: Spacing.xl, alignItems: 'center', gap: Spacing.sm },
  emptyTitle: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.h5, fontWeight: Typography.weight.bold },
  emptySub: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, textAlign: 'center' },
  emptyBtn: { marginTop: Spacing.xs, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: Radius.md },
  emptyBtnText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
});
