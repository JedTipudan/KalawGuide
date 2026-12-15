import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image,
  TouchableOpacity, TextInput, ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTheme } from '../../../contexts/ThemeContext';
import { KalawAssistanceFAB } from '../../../components/assistant/KalawAssistanceFAB';
import { getDatabase } from '../../../database/migrations/init';
import { placeImage } from '../../../utils/placeImages';
import { feeLabel } from '../../../utils/priceLabel';
import { Typography } from '../../../constants/tokens';
import { FadeIn } from '../../../components/motion/FadeIn';
import { PressableScale } from '../../../components/motion/PressableScale';
import { staggerDelay } from '../../../components/motion/motion';
import {
  ALL_MATI_LOCATION,
  extractCategories,
  extractLocations,
  filterDestinations,
} from '../../../features/explore/exploreFilter';

interface DestinationRow {
  id: string; name: string; description: string;
  location: string; cover_image_url: string | null;
  estimated_fee: number | null; fee_verified: number;
  category_name: string | null; category_color: string | null;
}

type PickerKind = 'category' | 'location' | null;

export default function ExploreScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [destinations, setDestinations] = useState<DestinationRow[]>([]);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeLocation, setActiveLocation] = useState(ALL_MATI_LOCATION);
  const [picker, setPicker] = useState<PickerKind>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const db = await getDatabase();
      const rows = await db.getAllAsync<DestinationRow>(`
        SELECT d.id, d.name, d.description, d.location, d.cover_image_url,
               d.estimated_fee, d.fee_verified, c.name as category_name, c.color as category_color
        FROM destinations d
        LEFT JOIN destination_categories c ON d.category_id = c.id
        WHERE d.is_active = 1
        ORDER BY d.is_featured DESC, d.name ASC
      `);
      setDestinations(rows);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void loadData(); }, [loadData]));

  const filterable = useMemo(
    () => destinations.map(d => ({ ...d, categoryName: d.category_name })),
    [destinations]
  );

  const categories = useMemo(() => extractCategories(filterable), [filterable]);
  const locations = useMemo(() => extractLocations(filterable), [filterable]);

  const filtered = useMemo(
    () =>
      filterDestinations(filterable, {
        search,
        category: activeCategory,
        location: activeLocation,
      }),
    [filterable, search, activeCategory, activeLocation]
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

  const pickerOptions = picker === 'category' ? categories : locations;
  const pickerSelected = picker === 'category' ? activeCategory : activeLocation;

  function handlePick(option: string) {
    if (picker === 'category') setActiveCategory(option);
    else if (picker === 'location') setActiveLocation(option);
    setPicker(null);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Nav bar */}
      <View style={[styles.navBar, { backgroundColor: colors.surface }]}>
        <Text style={[styles.navTitle, { color: colors.primary }]}>Explore destinations</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Title */}
          <Text style={[styles.title, { color: colors.text }]}>Explore destinations</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            Discover Mati City, Davao Oriental, one experience at a time.
          </Text>

          {/* Search */}
          <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Search destinations or locations"
              placeholderTextColor={colors.muted}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {/* Filter buttons */}
          <TouchableOpacity
            style={[
              styles.filterBtn,
              {
                backgroundColor: activeCategory !== 'All' ? colors.primary + '15' : colors.surface,
                borderColor: activeCategory !== 'All' ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setPicker('category')}
            accessibilityRole="button"
            accessibilityLabel="Filter by category"
            activeOpacity={0.8}
          >
            <Text style={[styles.filterBtnText, { color: activeCategory !== 'All' ? colors.primary : colors.text }]}>
              Category: {activeCategory} ▾
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterBtn,
              {
                backgroundColor: activeLocation !== ALL_MATI_LOCATION ? colors.primary + '15' : colors.surface,
                borderColor: activeLocation !== ALL_MATI_LOCATION ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setPicker('location')}
            accessibilityRole="button"
            accessibilityLabel="Filter by Mati City area"
            activeOpacity={0.8}
          >
            <Text style={[styles.filterBtnText, { color: activeLocation !== ALL_MATI_LOCATION ? colors.primary : colors.text }]}>
              Area: {activeLocation} ▾
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => router.push('/(tourist)/map' as any)}
            accessibilityRole="button"
            accessibilityLabel="Open map view"
            activeOpacity={0.8}
          >
            <Text style={[styles.filterBtnText, { color: colors.primary }]}>🗺 Open Map View</Text>
          </TouchableOpacity>

          {hasActiveFilters && (
            <TouchableOpacity
              style={[styles.clearFilterBtn, { borderColor: colors.border }]}
              onPress={clearFilters}
              accessibilityRole="button"
            >
              <Text style={[styles.clearFilterText, { color: colors.primary }]}>✕ Clear filters</Text>
            </TouchableOpacity>
          )}

          {/* Section heading */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionHeading, { color: colors.text }]}>Explore the coast and beyond</Text>
            <Text style={[styles.resultCount, { color: colors.muted }]}>
              {filtered.length} destination{filtered.length !== 1 ? 's' : ''}
            </Text>
          </View>

          {/* Destination cards */}
          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 32 }} />
          ) : filtered.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.emptyText, { color: colors.muted }]}>No destinations match your filters.</Text>
              {hasActiveFilters && (
                <TouchableOpacity
                  style={[styles.resetBtn, { backgroundColor: colors.primary }]}
                  onPress={clearFilters}
                  accessibilityRole="button"
                >
                  <Text style={[styles.resetBtnText, { color: colors.onPrimary }]}>Reset Filters</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            filtered.map((dest, i) => (
              <FadeIn key={dest.id} delay={staggerDelay(i)}>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={dest.name}
                  pressedScale={0.98}
                  style={[styles.destCard, { backgroundColor: colors.surface }]}
                  onPress={() => router.push({ pathname: '/(tourist)/destination/[id]', params: { id: dest.id } } as any)}
                >
                  <Image source={placeImage(dest.name, dest.cover_image_url, dest.category_name ?? undefined)} style={styles.destImage} resizeMode="cover" />
                  <View style={styles.destInfo}>
                    <Text style={[styles.destRegion, { color: colors.accent }]}>
                      {(dest.category_name ? `${dest.category_name} · ` : '') + dest.location.toUpperCase()}
                    </Text>
                    <Text style={[styles.destName, { color: colors.text }]}>{dest.name}</Text>
                    <Text style={[styles.destDesc, { color: colors.muted }]} numberOfLines={1}>
                      {dest.description}
                    </Text>
                    <Text style={[styles.destFee, { color: colors.primary, fontWeight: '700' }]}>
                      {feeLabel(dest.estimated_fee, dest.fee_verified)}
                    </Text>
                    <Text style={[styles.destViewDetails, { color: colors.primary }]}>View Details  ↗</Text>
                  </View>
                </PressableScale>
              </FadeIn>
            ))
          )}

          {/* Info card */}
          <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.infoTitle, { color: colors.text }]}>Travel with reliable information</Text>
            <Text style={[styles.infoBody, { color: colors.muted }]}>
              Entrance fees, permits, transport details, and local rules are shown only when verified. Check information freshness before traveling.
            </Text>
          </View>

          {/* Refresh */}
          <TouchableOpacity
            style={[styles.loadMoreBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={loadData}
            activeOpacity={0.8}
          >
            <Text style={[styles.loadMoreText, { color: colors.text }]}>Refresh destinations</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Filter Picker Modal */}
      <Modal
        visible={picker !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPicker(null)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setPicker(null)}
        >
          <View
            style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onStartShouldSetResponder={() => true}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {picker === 'category' ? 'Filter by Category' : 'Filter by Mati City Area'}
            </Text>
            <ScrollView style={styles.modalList}>
              {pickerOptions.map(option => {
                const selected = pickerSelected.toLowerCase() === option.toLowerCase();
                return (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.modalOption,
                      {
                        backgroundColor: selected ? colors.primary + '15' : 'transparent',
                        borderBottomColor: colors.border,
                      },
                    ]}
                    onPress={() => handlePick(option)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.modalOptionText, { color: selected ? colors.primary : colors.text }]}>
                      {option}
                    </Text>
                    {selected && <Text style={[styles.modalCheck, { color: colors.primary }]}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={[styles.modalCloseBtn, { borderColor: colors.border }]}
              onPress={() => setPicker(null)}
              accessibilityRole="button"
            >
              <Text style={[styles.modalCloseText, { color: colors.text }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <KalawAssistanceFAB />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  navBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 18,
  },
  navTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 21, fontWeight: Typography.weight.bold },
  scroll: { paddingBottom: 100 },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 72, gap: 16 },
  title: { fontFamily: Typography.fontFamilyBody, fontSize: 28, fontWeight: Typography.weight.bold },
  subtitle: { fontFamily: Typography.fontFamilyBody, fontSize: 15, marginTop: -8 },
  searchBar: {
    borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  searchInput: {
    fontFamily: Typography.fontFamilyBody, fontSize: 14,
    fontWeight: Typography.weight.semiBold, padding: 0,
  },
  filterBtn: {
    borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 13,
  },
  filterBtnText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.semiBold },
  clearFilterBtn: {
    alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 7,
  },
  clearFilterText: { fontFamily: Typography.fontFamilyBody, fontSize: 13, fontWeight: Typography.weight.semiBold },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  sectionHeading: { fontFamily: Typography.fontFamilyBody, fontSize: 22, fontWeight: Typography.weight.bold, flex: 1 },
  resultCount: { fontFamily: Typography.fontFamilyBody, fontSize: 13 },
  destCard: { borderRadius: 18, overflow: 'hidden', gap: 0 },
  destImage: { width: '100%', height: 200, borderRadius: 18 },
  destInfo: { paddingHorizontal: 18, paddingBottom: 20, paddingTop: 12, gap: 4 },
  destRegion: { fontFamily: Typography.fontFamilyBody, fontSize: 11, fontWeight: Typography.weight.bold },
  destName: { fontFamily: Typography.fontFamilyBody, fontSize: 21, fontWeight: Typography.weight.bold },
  destDesc: { fontFamily: Typography.fontFamilyBody, fontSize: 14 },
  destFee: { fontFamily: Typography.fontFamilyBody, fontSize: 12 },
  destViewDetails: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.bold },
  infoCard: { borderRadius: 18, padding: 24, gap: 14 },
  infoTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 18, fontWeight: Typography.weight.bold },
  infoBody: { fontFamily: Typography.fontFamilyBody, fontSize: 14 },
  loadMoreBtn: {
    borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 13,
    alignItems: 'center',
  },
  loadMoreText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.semiBold },
  emptyCard: { borderRadius: 18, padding: 24, alignItems: 'center', gap: 12 },
  emptyText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, textAlign: 'center' },
  resetBtn: { borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  resetBtnText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.semiBold },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center', alignItems: 'center', padding: 24,
  },
  modalCard: {
    width: '100%', maxWidth: 380, maxHeight: '70%',
    borderRadius: 18, borderWidth: 1, padding: 20, gap: 12,
  },
  modalTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 18, fontWeight: Typography.weight.bold },
  modalList: { flexGrow: 0 },
  modalOption: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 13, paddingHorizontal: 12, borderRadius: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalOptionText: { fontFamily: Typography.fontFamilyBody, fontSize: 15, fontWeight: Typography.weight.medium },
  modalCheck: { fontSize: 16, fontWeight: '700' },
  modalCloseBtn: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  modalCloseText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.semiBold },
});
