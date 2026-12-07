import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Modal, ScrollView, TouchableOpacity, Switch, TextInput,
  Platform, Alert, ActivityIndicator, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { KalawButton } from '../common/KalawButton';
import { PinLocationField } from './PinLocationField';
import { Typography, Spacing, Radius } from '../../constants/tokens';
import { logActivity } from '../../services/admin/activityLog';
import {
  AdminPrice, addListingPrice, getBusinessPin, getBusinessPrices, parseAmount, removePrice,
  setBusinessPin, updatePrice, validatePrice,
} from '../../services/admin/priceAdmin';
import type { LatLng } from '../../utils/coordinates';
import { formatCurrency } from '../../utils/helpers';

interface Props {
  business: { id: string; name: string } | null;
  onClose: () => void;
}

const KIND_LABEL: Record<AdminPrice['kind'], string> = { listing: 'Price', service: 'Service', product: 'Product' };

function confirmAction(title: string, message: string, onYes: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n\n${message}`)) onYes(); return; }
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: onYes }]);
}

/** Admin: edit every price tourists see for one business, and its map pin. Changes go live at once. */
export function BusinessPriceEditor({ business, onClose }: Props) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [rows, setRows] = useState<(AdminPrice & { amountText: string; dirty: boolean })[]>([]);
  const [pin, setPin] = useState<LatLng | null>(null);
  const [pinDirty, setPinDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState({ title: '', amount: '', unit: 'per person', verified: true });

  // Bumped after adding a price, to read the list again.
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!business) return;
    let alive = true;
    Promise.all([getBusinessPrices(business.id), getBusinessPin(business.id)])
      .then(([prices, p]) => {
        if (!alive) return;
        setRows(prices.map(r => ({ ...r, amountText: String(r.amount), dirty: false })));
        setPin(p);
        setPinDirty(false);
      })
      .catch(() => { if (alive) setError('Could not load this business\'s prices.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [business, reloadTick]);

  function close() {
    setMessage(''); setError(''); setLoading(true); setRows([]);
    onClose();
  }

  const log = (action: string, details: string) =>
    logActivity({ userId: user?.id ?? null, action, entityType: 'price', entityId: business!.id, entityName: business!.name, details });

  function change(i: number, patch: Partial<AdminPrice & { amountText: string }>) {
    setRows(prev => prev.map((r, j) => (j === i ? { ...r, ...patch, dirty: true } : r)));
    setMessage('');
  }

  async function saveRow(i: number) {
    const r = rows[i];
    const next: AdminPrice = { ...r, amount: parseAmount(r.amountText) };
    const err = validatePrice({ title: next.title, amount: r.amountText });
    if (err) { setError(err); return; }
    try {
      await updatePrice(next);
      await log('price_edited_by_admin', `${next.title}: ${formatCurrency(next.amount)} ${next.unit} (${next.verified ? 'verified' : 'estimate'})`);
      setRows(prev => prev.map((x, j) => (j === i ? { ...next, amountText: String(next.amount), dirty: false } : x)));
      setError(''); setMessage(`Saved "${next.title}". Tourists see it now.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save.'); }
  }

  function remove(i: number) {
    const r = rows[i];
    confirmAction('Remove price', `Remove "${r.title}" from ${business!.name}? Tourists will no longer see it.`, async () => {
      await removePrice(r);
      await log('price_removed_by_admin', r.title);
      setRows(prev => prev.filter((_, j) => j !== i));
      setMessage(`Removed "${r.title}".`);
    });
  }

  async function add() {
    const err = validatePrice({ title: adding.title, amount: adding.amount });
    if (err) { setError(err); return; }
    try {
      const amount = parseAmount(adding.amount);
      await addListingPrice(business!.id, { ...adding, amount });
      await log('price_added_by_admin', `${adding.title}: ${formatCurrency(amount)} ${adding.unit}`);
      setAdding({ title: '', amount: '', unit: 'per person', verified: true });
      setError(''); setMessage('Price added.');
      setReloadTick(t => t + 1);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not add the price.'); }
  }

  async function savePin() {
    await setBusinessPin(business!.id, pin);
    await log('pin_moved_by_admin', pin ? `${pin.lat}, ${pin.lng}` : 'removed');
    setPinDirty(false);
    setMessage('Map pin saved.');
  }

  const input = [styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }];

  return (
    <Modal visible={!!business} animationType="slide" presentationStyle="pageSheet" transparent={Platform.OS === 'web'} onRequestClose={close}>
      <View style={Platform.OS === 'web' ? styles.webBackdrop : styles.flex}>
        <SafeAreaView style={[styles.sheet, { backgroundColor: colors.background }]}>
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <View style={styles.flex}>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>Prices & map pin</Text>
                <Text style={[styles.sub, { color: colors.muted }]} numberOfLines={1}>{business?.name}</Text>
              </View>
              <TouchableOpacity onPress={close} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
                <Text style={[styles.closeText, { color: colors.muted }]}>✕</Text>
              </TouchableOpacity>
            </View>

            {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
              <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
                <Text style={[styles.note, { color: colors.muted }]}>
                  {'Changes go live right away, without the owner’s approval. Turn on “Verified” only when you have confirmed the price (for example, with the business or its official page).'}
                </Text>
                {!!message && <Text style={[styles.ok, { color: colors.success }]} accessibilityLiveRegion="polite">✓ {message}</Text>}
                {!!error && <Text style={[styles.err, { color: colors.danger }]} accessibilityLiveRegion="polite">{error}</Text>}

                {rows.length === 0 && <Text style={[styles.note, { color: colors.muted }]}>This business has no published prices yet.</Text>}
                {rows.map((r, i) => (
                  <View key={`${r.kind}-${r.id}`} style={[styles.card, { backgroundColor: colors.surface, borderColor: r.dirty ? colors.primary : colors.border }]}>
                    <Text style={[styles.kind, { color: colors.accent }]}>{KIND_LABEL[r.kind].toUpperCase()}</Text>
                    <TextInput style={input} value={r.title} onChangeText={t => change(i, { title: t })} placeholder="Name" placeholderTextColor={colors.muted} accessibilityLabel="Price name" />
                    <View style={styles.row}>
                      <View style={[styles.peso, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                        <Text style={{ color: colors.muted }}>₱</Text>
                        <TextInput style={[styles.amount, { color: colors.text }]} value={r.amountText} onChangeText={t => change(i, { amountText: t })} keyboardType="decimal-pad" accessibilityLabel="Amount in pesos" />
                      </View>
                      {r.kind !== 'product' && (
                        <TextInput style={[input, styles.flex]} value={r.unit} onChangeText={t => change(i, { unit: t })} placeholder="per person" placeholderTextColor={colors.muted} accessibilityLabel="Unit" />
                      )}
                    </View>
                    <View style={styles.rowBetween}>
                      <View style={styles.row}>
                        <Switch value={r.verified} onValueChange={v => change(i, { verified: v })} trackColor={{ false: colors.border, true: colors.success + '80' }} thumbColor={r.verified ? colors.success : colors.muted} accessibilityLabel="Verified price" />
                        <Text style={[styles.toggleText, { color: r.verified ? colors.success : colors.warning }]}>{r.verified ? '✅ Verified' : 'Estimate'}</Text>
                      </View>
                      <View style={styles.row}>
                        <TouchableOpacity onPress={() => remove(i)} style={[styles.smallBtn, { borderColor: colors.danger + '80' }]} accessibilityRole="button" accessibilityLabel={`Remove ${r.title}`}>
                          <Text style={[styles.smallText, { color: colors.danger }]}>Remove</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => saveRow(i)} disabled={!r.dirty} style={[styles.smallBtn, { backgroundColor: r.dirty ? colors.primary : colors.border, borderColor: 'transparent' }]} accessibilityRole="button" accessibilityLabel={`Save ${r.title}`}>
                          <Text style={[styles.smallText, { color: r.dirty ? colors.onPrimary : colors.muted }]}>Save</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ))}

                <View style={[styles.card, { backgroundColor: colors.subtle, borderColor: colors.border }]}>
                  <Text style={[styles.kind, { color: colors.accent }]}>ADD A PRICE</Text>
                  <TextInput style={input} value={adding.title} onChangeText={t => setAdding(a => ({ ...a, title: t }))} placeholder="e.g. Day-use entrance" placeholderTextColor={colors.muted} accessibilityLabel="New price name" />
                  <View style={styles.row}>
                    <View style={[styles.peso, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                      <Text style={{ color: colors.muted }}>₱</Text>
                      <TextInput style={[styles.amount, { color: colors.text }]} value={adding.amount} onChangeText={t => setAdding(a => ({ ...a, amount: t }))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.muted} accessibilityLabel="New amount in pesos" />
                    </View>
                    <TextInput style={[input, styles.flex]} value={adding.unit} onChangeText={t => setAdding(a => ({ ...a, unit: t }))} placeholder="per person" placeholderTextColor={colors.muted} accessibilityLabel="New unit" />
                  </View>
                  <View style={styles.rowBetween}>
                    <View style={styles.row}>
                      <Switch value={adding.verified} onValueChange={v => setAdding(a => ({ ...a, verified: v }))} trackColor={{ false: colors.border, true: colors.success + '80' }} thumbColor={adding.verified ? colors.success : colors.muted} accessibilityLabel="New price verified" />
                      <Text style={[styles.toggleText, { color: adding.verified ? colors.success : colors.warning }]}>{adding.verified ? '✅ Verified' : 'Estimate'}</Text>
                    </View>
                    <KalawButton label="Add price" size="sm" onPress={add} />
                  </View>
                </View>

                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: pinDirty ? colors.primary : colors.border }]}>
                  <PinLocationField value={pin} onChange={p => { setPin(p); setPinDirty(true); setMessage(''); }} />
                  <KalawButton label="Save map pin" onPress={savePin} disabled={!pinDirty} fullWidth />
                </View>
              </ScrollView>
            )}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  webBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { flex: 1, width: '100%', maxWidth: 720, maxHeight: '100%', borderRadius: Platform.OS === 'web' ? Radius.lg : 0, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', padding: Spacing.base, borderBottomWidth: 1, gap: Spacing.md },
  title: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.h5, fontWeight: Typography.weight.bold },
  sub: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 20 },
  body: { padding: Spacing.base, gap: Spacing.md, paddingBottom: 48 },
  note: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.label, lineHeight: 18 },
  ok: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
  err: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body },
  card: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.sm },
  kind: { fontFamily: Typography.fontFamilyBody, fontSize: 11, fontWeight: Typography.weight.bold, letterSpacing: 0.5 },
  input: { borderWidth: 1, borderRadius: Radius.sm, paddingHorizontal: Spacing.md, paddingVertical: 10, fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, minHeight: 44 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: Spacing.sm },
  peso: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: Radius.sm, paddingHorizontal: Spacing.md, minHeight: 44, width: 140, gap: 4 },
  amount: { flex: 1, fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.bodyLg, fontWeight: Typography.weight.semiBold, paddingVertical: 8 },
  toggleText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
  smallBtn: { borderWidth: 1, borderRadius: Radius.sm, paddingHorizontal: Spacing.md, minHeight: 40, justifyContent: 'center' },
  smallText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.label, fontWeight: Typography.weight.semiBold },
});
