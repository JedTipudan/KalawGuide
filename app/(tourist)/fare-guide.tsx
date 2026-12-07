import React, { useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { Typography } from '../../constants/tokens';
import { KalawAssistanceFAB } from '../../components/assistant/KalawAssistanceFAB';
import {
  BASE_KM, DEFAULT_FUEL_PRICE, DEFAULT_FUEL_PRICE_AS_OF, DISTANCE_TIERS, FUEL_COLUMNS, ISSUER, ORDINANCE,
  ORIGINS, POSTING_FINE, RouteFare, discounted, distanceFare, distanceTier, fuelColumn, searchRoutes,
} from '../../features/fares/fareMatrix';

const peso = (n: number) => `₱${n.toFixed(2)}`;

/**
 * Fair Fare Guide: Mati City's official bao-bao and tricycle fares, so tourists know the legal fare before they
 * ride. Bundled data, so it works offline. Opened from Home, Profile, a destination page or the assistant.
 */
export default function FareGuideScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string }>();

  const [fuelText, setFuelText] = useState(String(DEFAULT_FUEL_PRICE));
  const [origin, setOrigin] = useState(ORIGINS[1].id);
  const [query, setQuery] = useState(params.q ?? '');
  const [picked, setPicked] = useState<RouteFare | null>(null);
  const [kmText, setKmText] = useState('');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const pick = (f: RouteFare) => { setPicked(f); scrollRef.current?.scrollTo({ y: 0, animated: true }); };

  const fuel = Number(fuelText.replace(/,/g, ''));
  const validFuel = isFinite(fuel) && fuel > 0;
  const col = validFuel ? fuelColumn(fuel) : null;
  const tier = validFuel ? distanceTier(fuel) : null;
  const routes = useMemo(() => searchRoutes(query, origin), [query, origin]);
  const km = Number(kmText);
  const estimate = validFuel && kmText ? distanceFare(km, fuel) : null;

  const card = [styles.card, { backgroundColor: colors.surface }];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {Platform.OS !== 'web' && (
        <View style={[styles.navBar, { backgroundColor: colors.surface }]}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tourist)/(tabs)/home' as any))}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={[styles.navTitle, { color: colors.primary }]}>‹ Fair Fare Guide</Text>
          </TouchableOpacity>
        </View>
      )}

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.content}>
            <View style={{ gap: 6 }}>
              <Text style={[styles.title, { color: colors.text }]}>🛺 Know the fare before you ride</Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                Official bao-bao and tricycle fares in Mati City, set by {ORDINANCE}. Fares are per passenger. Works offline.
              </Text>
            </View>

            {/* Show-the-driver card for the route the tourist tapped */}
            {picked && col !== null && (
              <View style={[styles.showCard, { backgroundColor: colors.primary }]} accessibilityLiveRegion="polite">
                <Text style={[styles.showLabel, { color: colors.onPrimary }]}>OFFICIAL FARE · PER PASSENGER</Text>
                <Text style={[styles.showFare, { color: colors.onPrimary }]}>{peso(picked.fares[col])}</Text>
                <Text style={[styles.showRoute, { color: colors.onPrimary }]}>
                  {ORIGINS.find(o => o.id === picked.origin)?.short} → {picked.to}
                </Text>
                <Text style={[styles.showMeta, { color: colors.onPrimary }]}>
                  Senior / PWD / student: {peso(discounted(picked.fares[col]))} · Fuel column {FUEL_COLUMNS[col].label}
                </Text>
                <Text style={[styles.showMeta, { color: colors.onPrimary }]}>
                  “Ang plete sumala sa taripa sa Siyudad sa Mati.” · {ORDINANCE}
                </Text>
                <TouchableOpacity onPress={() => setPicked(null)} accessibilityRole="button" style={[styles.showClose, { borderColor: colors.onPrimary }]}>
                  <Text style={[styles.chipText, { color: colors.onPrimary }]}>Close</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Fuel price picks the column */}
            <View style={card}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>1 · Today&apos;s fuel price</Text>
              <Text style={[styles.body, { color: colors.muted }]}>
                Fares follow the pump price of gasoline. We start from ₱{DEFAULT_FUEL_PRICE}/L ({DEFAULT_FUEL_PRICE_AS_OF}); change it to the price you see at a gas station.
              </Text>
              <View style={[styles.inputRow, { borderColor: colors.border }]}>
                <Text style={[styles.inputPrefix, { color: colors.text }]}>₱</Text>
                <TextInput
                  value={fuelText}
                  onChangeText={setFuelText}
                  keyboardType="decimal-pad"
                  style={[styles.input, { color: colors.text }]}
                  accessibilityLabel="Fuel price per liter in pesos"
                />
                <Text style={[styles.inputPrefix, { color: colors.muted }]}>per liter</Text>
              </View>
              <Text style={[styles.note, { color: col !== null ? colors.success : colors.warning }]}>
                {!validFuel ? 'Enter a fuel price.'
                  : col !== null ? `Route fares use the ${FUEL_COLUMNS[col].label} column.`
                  : 'The city route table only covers ₱40–99.99/L. Use the distance estimate below and agree on the fare first.'}
              </Text>
            </View>

            {/* Route finder */}
            <View style={card}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>2 · Find your route</Text>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>From</Text>
              <View style={styles.chipRow}>
                {ORIGINS.map(o => {
                  const active = o.id === origin;
                  return (
                    <TouchableOpacity
                      key={o.id}
                      onPress={() => { setOrigin(o.id); setPicked(null); }}
                      style={[styles.chip, { backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.border }]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.chipText, { color: active ? colors.onPrimary : colors.text }]}>{o.short}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>To</Text>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search a place, e.g. Dahican Beach, DOrSU"
                placeholderTextColor={colors.muted}
                style={[styles.search, { color: colors.text, borderColor: colors.border }]}
                accessibilityLabel="Search destination"
              />
              {routes.length === 0 ? (
                <Text style={[styles.body, { color: colors.muted }]}>
                  Not on the route list from {ORIGINS.find(o => o.id === origin)?.short}. Try another starting point, or use the distance estimate below.
                </Text>
              ) : routes.map(f => (
                <TouchableOpacity
                  key={f.origin + f.to}
                  onPress={() => pick(f)}
                  style={[styles.routeRow, { borderColor: colors.border }]}
                  accessibilityRole="button"
                  accessibilityLabel={`${f.to}${col !== null ? `, ${f.fares[col]} pesos` : ''}. Show the driver.`}
                >
                  <Text style={[styles.routeTo, { color: colors.text }]}>{f.to}</Text>
                  {col !== null ? (
                    <View style={styles.routeFare}>
                      <Text style={[styles.fare, { color: colors.primary }]}>{peso(f.fares[col])}</Text>
                      <Text style={[styles.discount, { color: colors.muted }]}>{peso(discounted(f.fares[col]))} discounted</Text>
                    </View>
                  ) : (
                    <Text style={[styles.discount, { color: colors.muted }]}>{f.fares.map(n => `₱${n}`).join(' / ')}</Text>
                  )}
                </TouchableOpacity>
              ))}
              <Text style={[styles.note, { color: colors.muted }]}>Tap a route to show the fare to your driver.</Text>
            </View>

            {/* Distance estimate */}
            <View style={card}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>3 · Not on the list? Estimate by distance</Text>
              <Text style={[styles.body, { color: colors.muted }]}>
                {tier
                  ? `Fuel tier ${tier.tier}: ₱${tier.base} for the first ${BASE_KM} km, then ₱${tier.perKm} for each added km.`
                  : `The per-km table covers fuel prices from ₱${DISTANCE_TIERS[0].min} to ₱200 per liter.`}
              </Text>
              <View style={[styles.inputRow, { borderColor: colors.border }]}>
                <TextInput
                  value={kmText}
                  onChangeText={setKmText}
                  keyboardType="decimal-pad"
                  placeholder="Distance"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, { color: colors.text }]}
                  accessibilityLabel="Distance in kilometers"
                />
                <Text style={[styles.inputPrefix, { color: colors.muted }]}>km</Text>
              </View>
              {estimate && (
                <View style={[styles.estimate, { backgroundColor: colors.subtle }]}>
                  <Text style={[styles.fare, { color: colors.primary }]}>About {peso(estimate.fare)}</Text>
                  <Text style={[styles.discount, { color: colors.text }]}>
                    ₱{estimate.base} base{estimate.addedKm ? ` + ${estimate.addedKm} km × ₱${estimate.perKm}` : ''} · senior / PWD / student {peso(discounted(estimate.fare))}
                  </Text>
                </View>
              )}
              <Text style={[styles.note, { color: colors.muted }]}>
                An estimate: road distance and the kind of ride can change the fare, so agree on it before you ride. Google Maps directions show the road distance.
              </Text>
            </View>

            {/* Anti-overcharging tips */}
            <View style={card}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>🛡 Avoid being overcharged</Text>
              {[
                `Look for the taripa (fare matrix). The ordinance requires it to be posted inside every bao-bao and tricycle, with a ₱${POSTING_FINE} fine if it isn't.`,
                'The fares above are per passenger. Ask “Pila ang plete?” (How much is the fare?) before you ride.',
                'Seniors, PWDs and students pay 20% less. Show your ID.',
                'Hiring the whole bao-bao or tricycle (special trip / “pakyaw”) is not on the matrix, so agree on the total before you leave.',
                'Write down the vehicle’s body number. You need it if you report an overcharge.',
                `To report overcharging: ${ISSUER}.`,
              ].map(t => (
                <Text key={t} style={[styles.tip, { color: colors.text }]}>• {t}</Text>
              ))}
            </View>

            <Text style={[styles.note, { color: colors.muted }]}>
              Source: {ORDINANCE} (amending Ordinance No. 67, s. 2011), City Proper Fare Rate Matrix, and the city&apos;s per-km fare tier table. Transcribed by the KalawGuide team; the taripa posted in the vehicle is the final word.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {Platform.OS !== 'web' && <KalawAssistanceFAB />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  navBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 18 },
  navTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 21, fontWeight: Typography.weight.bold },
  scroll: { paddingBottom: 100 },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 72, gap: 20 },
  title: { fontFamily: Typography.fontFamilyBody, fontSize: 26, fontWeight: Typography.weight.bold },
  subtitle: { fontFamily: Typography.fontFamilyBody, fontSize: 15, lineHeight: 22 },
  card: { borderRadius: 18, padding: 20, gap: 12 },
  cardTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 18, fontWeight: Typography.weight.bold },
  body: { fontFamily: Typography.fontFamilyBody, fontSize: 14, lineHeight: 20 },
  note: { fontFamily: Typography.fontFamilyBody, fontSize: 12, lineHeight: 18 },
  fieldLabel: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.semiBold },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, gap: 8 },
  inputPrefix: { fontFamily: Typography.fontFamilyBody, fontSize: 15 },
  input: { flex: 1, fontFamily: Typography.fontFamilyBody, fontSize: 18, fontWeight: Typography.weight.semiBold, paddingVertical: 12 },
  search: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontFamily: Typography.fontFamilyBody, fontSize: 15 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.semiBold },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingTop: 12 },
  routeTo: { flex: 1, fontFamily: Typography.fontFamilyBody, fontSize: 14, lineHeight: 20 },
  routeFare: { alignItems: 'flex-end' },
  fare: { fontFamily: Typography.fontFamilyBody, fontSize: 20, fontWeight: Typography.weight.bold },
  discount: { fontFamily: Typography.fontFamilyBody, fontSize: 12 },
  estimate: { borderRadius: 12, padding: 14, gap: 4 },
  tip: { fontFamily: Typography.fontFamilyBody, fontSize: 14, lineHeight: 21 },
  showCard: { borderRadius: 20, padding: 24, gap: 8, alignItems: 'center' },
  showLabel: { fontFamily: Typography.fontFamilyBody, fontSize: 12, fontWeight: Typography.weight.bold, letterSpacing: 1 },
  showFare: { fontFamily: Typography.fontFamilyBody, fontSize: 56, fontWeight: Typography.weight.bold },
  showRoute: { fontFamily: Typography.fontFamilyBody, fontSize: 16, fontWeight: Typography.weight.semiBold, textAlign: 'center' },
  showMeta: { fontFamily: Typography.fontFamilyBody, fontSize: 13, textAlign: 'center', opacity: 0.9 },
  showClose: { marginTop: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8 },
});
