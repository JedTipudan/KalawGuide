import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  TouchableOpacity, RefreshControl, Platform, Modal, TextInput,
  KeyboardAvoidingView,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { KalawAssistanceFAB } from '../../components/assistant/KalawAssistanceFAB';
import {
  BudgetPlanRow,
  ExpenseRow,
  computeExpenseSummary,
  createUserBudget,
  deleteUserBudget,
  deleteUserExpense,
  getBudgetBreakdown,
  listUserBudgets,
  listUserExpenses,
  updateUserBudget,
} from '../../services/budget/expenseTrackerService';
import { formatShortDate } from '../../utils/helpers';
import { Typography } from '../../constants/tokens';
import { ExpenseCategory } from '../../types';

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  accommodation: 'Accommodation',
  food: 'Food',
  activities: 'Activities',
  shopping: 'Shopping',
  other: 'Other',
};

type BudgetModalMode = 'add' | 'edit';

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

export default function ExpensesScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const [budgets, setBudgets] = useState<BudgetPlanRow[]>([]);
  const [selectedBudgetId, setSelectedBudgetId] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit budget modal state
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [budgetModalMode, setBudgetModalMode] = useState<BudgetModalMode>('add');
  const [budgetTitle, setBudgetTitle] = useState('');
  const [budgetAccommodation, setBudgetAccommodation] = useState('');
  const [budgetFood, setBudgetFood] = useState('');
  const [budgetActivities, setBudgetActivities] = useState('');
  const [budgetOther, setBudgetOther] = useState('');
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [savingBudget, setSavingBudget] = useState(false);

  // Delete confirmation modal state (works reliably on web, iOS, and Android)
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const [loadedBudgets, loadedExpenses] = await Promise.all([
      listUserBudgets(user.id),
      listUserExpenses(user.id),
    ]);
    setBudgets(loadedBudgets);
    setSelectedBudgetId(prev =>
      prev && loadedBudgets.some(b => b.id === prev) ? prev : (loadedBudgets[0]?.id ?? null)
    );
    setExpenses(loadedExpenses);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const activeBudget = useMemo(
    () => budgets.find(b => b.id === selectedBudgetId) ?? budgets[0] ?? null,
    [budgets, selectedBudgetId]
  );

  const summary = useMemo(
    () => computeExpenseSummary(activeBudget, expenses),
    [activeBudget, expenses]
  );

  const base = Platform.OS === 'web' ? '/(web)' : '/(tourist)';

  function openAddBudgetModal() {
    setBudgetModalMode('add');
    setBudgetTitle('Mati City Trip');
    setBudgetAccommodation('4000');
    setBudgetFood('3000');
    setBudgetActivities('2000');
    setBudgetOther('1000');
    setBudgetError(null);
    setBudgetModalVisible(true);
  }

  function openEditBudgetModal() {
    if (!activeBudget) return;
    const breakdown = getBudgetBreakdown(activeBudget);
    setBudgetModalMode('edit');
    setBudgetTitle(activeBudget.title);
    setBudgetAccommodation(String(breakdown.accommodation));
    setBudgetFood(String(breakdown.food));
    setBudgetActivities(String(breakdown.activities));
    setBudgetOther(String(breakdown.miscellaneous));
    setBudgetError(null);
    setBudgetModalVisible(true);
  }

  async function handleSaveBudget() {
    if (!user) return;
    setBudgetError(null);

    const parseAmount = (raw: string) => {
      const cleaned = raw.replace(/,/g, '').trim();
      if (!cleaned) return 0;
      const n = Number(cleaned);
      return isNaN(n) ? NaN : n;
    };

    const input = {
      title: budgetTitle,
      accommodation: parseAmount(budgetAccommodation),
      food: parseAmount(budgetFood),
      activities: parseAmount(budgetActivities),
      miscellaneous: parseAmount(budgetOther),
    };

    setSavingBudget(true);
    try {
      let saved: BudgetPlanRow;
      if (budgetModalMode === 'edit' && activeBudget) {
        saved = await updateUserBudget(activeBudget.id, user.id, input);
      } else {
        saved = await createUserBudget(user.id, input);
      }
      setSelectedBudgetId(saved.id);
      setBudgetModalVisible(false);
      await load();
    } catch (e) {
      setBudgetError(e instanceof Error ? e.message : 'Could not save budget.');
    } finally {
      setSavingBudget(false);
    }
  }

  function requestRemoveBudget() {
    if (!user || !activeBudget) return;
    const target = activeBudget;
    setConfirmState({
      title: 'Remove Budget',
      message: `Remove "${target.title}"? Your recorded expenses will be kept.`,
      confirmLabel: 'Remove',
      onConfirm: async () => {
        await deleteUserBudget(target.id, user.id);
        await load();
      },
    });
  }

  function requestRemoveExpense(item: ExpenseRow) {
    if (!user) return;
    setConfirmState({
      title: 'Remove Expense',
      message: `Remove "${item.name}" (₱${item.amount.toLocaleString()})?`,
      confirmLabel: 'Remove',
      onConfirm: async () => {
        await deleteUserExpense(item.id, user.id);
        setExpenses(prev => prev.filter(e => e.id !== item.id));
      },
    });
  }

  async function runConfirmedAction() {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  }

  const modalPreviewTotal =
    (Number(budgetAccommodation.replace(/,/g, '')) || 0) +
    (Number(budgetFood.replace(/,/g, '')) || 0) +
    (Number(budgetActivities.replace(/,/g, '')) || 0) +
    (Number(budgetOther.replace(/,/g, '')) || 0);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Nav bar — mobile only; on web the top WebNav handles navigation */}
      {Platform.OS !== 'web' && (
        <View style={[styles.navBar, { backgroundColor: colors.surface }]}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tourist)/(tabs)/home' as any))}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={[styles.navTitle, { color: colors.primary }]}>‹ Expense tracker</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push(`${base}/settings` as any)}>
            <Text style={[styles.menuIcon, { color: colors.text }]}>☰</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.content}>
          <Text style={[styles.title, { color: colors.text }]}>Your trip spending</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            Compare your plan with your actual travel expenses.
          </Text>

          {/* Saved budget switcher when user has multiple budgets */}
          {budgets.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.budgetChips}>
              {budgets.map(b => {
                const selected = activeBudget?.id === b.id;
                return (
                  <TouchableOpacity
                    key={b.id}
                    style={[
                      styles.budgetChip,
                      {
                        backgroundColor: selected ? colors.primary : colors.surface,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedBudgetId(b.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.budgetChipText,
                        { color: selected ? colors.onPrimary : colors.text },
                      ]}
                      numberOfLines={1}
                    >
                      {b.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Summary cards */}
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.summaryCardLabel, { color: colors.muted }]}>Estimated budget</Text>
              <Text style={[styles.summaryCardValue, { color: colors.primary }]}>
                ₱{summary.estimated.toLocaleString()}
              </Text>
              <Text style={[styles.summaryCardSub, { color: colors.muted }]}>
                {activeBudget ? activeBudget.title : 'No budget set yet'}
              </Text>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={[styles.actionChip, { backgroundColor: colors.primary }]}
                  onPress={openAddBudgetModal}
                  accessibilityRole="button"
                  accessibilityLabel="Add budget"
                  activeOpacity={0.8}
                >
                  <Text style={[styles.actionChipText, { color: colors.onPrimary }]}>+ Add Budget</Text>
                </TouchableOpacity>
                {activeBudget && (
                  <>
                    <TouchableOpacity
                      style={[styles.actionChip, styles.actionChipOutline, { borderColor: colors.primary }]}
                      onPress={openEditBudgetModal}
                      accessibilityRole="button"
                      accessibilityLabel="Edit budget"
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.actionChipText, { color: colors.primary }]}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionChip, styles.actionChipOutline, { borderColor: colors.danger }]}
                      onPress={requestRemoveBudget}
                      accessibilityRole="button"
                      accessibilityLabel="Remove budget"
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.actionChipText, { color: colors.danger }]}>Remove</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>

            <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.summaryCardLabel, { color: colors.muted }]}>Actual expenses</Text>
              <Text style={[styles.summaryCardValue, { color: colors.primary }]}>
                ₱{summary.actual.toLocaleString()}
              </Text>
              <Text style={[styles.summaryCardSub, { color: colors.muted }]}>
                {expenses.length} recorded {expenses.length === 1 ? 'expense' : 'expenses'}
              </Text>
            </View>

            <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.summaryCardLabel, { color: colors.muted }]}>Remaining budget</Text>
              <Text
                style={[
                  styles.summaryCardValue,
                  { color: summary.isOverBudget ? colors.danger : colors.primary },
                ]}
              >
                {!activeBudget
                  ? '₱0'
                  : summary.remaining < 0
                    ? `-₱${Math.abs(summary.remaining).toLocaleString()}`
                    : `₱${summary.remaining.toLocaleString()}`}
              </Text>
              <Text
                style={[
                  styles.summaryCardSub,
                  { color: summary.isOverBudget ? colors.danger : colors.muted },
                ]}
              >
                {!activeBudget
                  ? 'Add a budget to track remaining'
                  : summary.isOverBudget
                    ? 'Over budget'
                    : `${summary.remainingPct}% remaining`}
              </Text>
            </View>
          </View>

          {/* Add Expense button */}
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            onPress={() => router.push(`${base}/add-expense` as any)}
            accessibilityRole="button"
            accessibilityLabel="Add expense"
            activeOpacity={0.8}
          >
            <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>+ Add Expense</Text>
          </TouchableOpacity>

          {/* Comparison card */}
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Your plan compared with your spending</Text>
            {summary.categories.map(cat => (
              <View key={cat.key} style={styles.catRow}>
                <Text style={[styles.catLabel, { color: colors.text }]}>
                  {cat.label} · Estimated ₱{cat.estimated.toLocaleString()} / Actual ₱{cat.actual.toLocaleString()}
                </Text>
                <View style={[styles.barBg, { backgroundColor: colors.subtle }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        backgroundColor: cat.isOver ? colors.danger : colors.accent,
                        width: `${cat.actual > 0 ? Math.max(4, cat.pct * 100) : 0}%` as any,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>

          {/* Expense history */}
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Recent expenses · {expenses.length} {expenses.length === 1 ? 'record' : 'records'}
            </Text>
            {expenses.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                No expenses recorded yet. Tap Add Expense above to log your trip spending.
              </Text>
            ) : (
              expenses.map(item => (
                <View key={item.id} style={[styles.historyItem, { borderBottomColor: colors.border }]}>
                  <View style={styles.historyInfo}>
                    <Text style={[styles.historyName, { color: colors.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.historyMeta, { color: colors.muted }]}>
                      {CATEGORY_LABELS[item.category] ?? item.category} · {formatShortDate(item.date)} · ₱{item.amount.toLocaleString()}
                    </Text>
                  </View>
                  <View style={styles.historyActions}>
                    <TouchableOpacity
                      onPress={() => router.push({ pathname: `${base}/add-expense`, params: { id: item.id } } as any)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${item.name}`}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={[styles.editText, { color: colors.primary }]}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => requestRemoveExpense(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${item.name}`}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={[styles.deleteText, { color: colors.danger }]}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* Add / Edit Budget Modal */}
      <Modal
        visible={budgetModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBudgetModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {budgetModalMode === 'edit' ? 'Edit Trip Budget' : 'Add Trip Budget'}
            </Text>

            <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalForm} keyboardShouldPersistTaps="handled">
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Budget name</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                  value={budgetTitle}
                  onChangeText={setBudgetTitle}
                  placeholder="e.g. Mati City Trip"
                  placeholderTextColor={colors.muted}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Accommodation (₱)</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                  value={budgetAccommodation}
                  onChangeText={setBudgetAccommodation}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Food (₱)</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                  value={budgetFood}
                  onChangeText={setBudgetFood}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Activities (₱)</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                  value={budgetActivities}
                  onChangeText={setBudgetActivities}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>Other expenses (₱)</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                  value={budgetOther}
                  onChangeText={setBudgetOther}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                />
              </View>

              <Text style={[styles.modalTotal, { color: colors.primary }]}>
                Total budget: ₱{modalPreviewTotal.toLocaleString()}
              </Text>

              {budgetError && (
                <Text style={[styles.errorText, { color: colors.danger }]}>{budgetError}</Text>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.actionChipOutline, { borderColor: colors.border }]}
                onPress={() => setBudgetModalVisible(false)}
                disabled={savingBudget}
                accessibilityRole="button"
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: savingBudget ? 0.7 : 1 }]}
                onPress={handleSaveBudget}
                disabled={savingBudget}
                accessibilityRole="button"
              >
                <Text style={[styles.modalBtnText, { color: colors.onPrimary }]}>
                  {savingBudget ? 'Saving…' : 'Save Budget'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={confirmState !== null}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!confirmBusy) setConfirmState(null); }}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{confirmState?.title}</Text>
            <Text style={[styles.confirmMessage, { color: colors.muted }]}>{confirmState?.message}</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.actionChipOutline, { borderColor: colors.border }]}
                onPress={() => setConfirmState(null)}
                disabled={confirmBusy}
                accessibilityRole="button"
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: colors.danger, opacity: confirmBusy ? 0.7 : 1 }]}
                onPress={runConfirmedAction}
                disabled={confirmBusy}
                accessibilityRole="button"
              >
                <Text style={[styles.modalBtnText, { color: colors.onPrimary }]}>
                  {confirmBusy ? 'Removing…' : (confirmState?.confirmLabel ?? 'Remove')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {Platform.OS !== 'web' && <KalawAssistanceFAB />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  navBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 18,
  },
  navTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 21, fontWeight: Typography.weight.bold },
  menuIcon: { fontFamily: Typography.fontFamilyBody, fontSize: 22 },
  scroll: { paddingBottom: 100 },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 72, gap: 28 },
  title: { fontFamily: Typography.fontFamilyBody, fontSize: 28, fontWeight: Typography.weight.bold },
  subtitle: { fontFamily: Typography.fontFamilyBody, fontSize: 15, marginTop: -20 },
  budgetChips: { gap: 10, paddingVertical: 2 },
  budgetChip: {
    borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, maxWidth: 220,
  },
  budgetChipText: { fontFamily: Typography.fontFamilyBody, fontSize: 13, fontWeight: Typography.weight.semiBold },
  summaryRow: { gap: 20 },
  summaryCard: { borderRadius: 18, padding: 24, gap: 12 },
  summaryCardLabel: { fontFamily: Typography.fontFamilyBody, fontSize: 12 },
  summaryCardValue: { fontFamily: Typography.fontFamilyBody, fontSize: 30, fontWeight: Typography.weight.bold },
  summaryCardSub: { fontFamily: Typography.fontFamilyBody, fontSize: 12 },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  actionChip: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  actionChipOutline: { borderWidth: 1, backgroundColor: 'transparent' },
  actionChipText: { fontFamily: Typography.fontFamilyBody, fontSize: 13, fontWeight: Typography.weight.semiBold },
  primaryBtn: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, alignItems: 'center' },
  primaryBtnText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.semiBold },
  card: { borderRadius: 18, padding: 24, gap: 14 },
  cardTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 22, fontWeight: Typography.weight.bold },
  catRow: { gap: 6 },
  catLabel: { fontFamily: Typography.fontFamilyBody, fontSize: 14 },
  barBg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  emptyText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, lineHeight: 20 },
  historyItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  historyInfo: { flex: 1, gap: 2 },
  historyName: { fontFamily: Typography.fontFamilyBody, fontSize: 15, fontWeight: Typography.weight.semiBold },
  historyMeta: { fontFamily: Typography.fontFamilyBody, fontSize: 13 },
  historyActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  editText: { fontFamily: Typography.fontFamilyBody, fontSize: 13, fontWeight: Typography.weight.bold },
  deleteText: { fontFamily: Typography.fontFamilyBody, fontSize: 13, fontWeight: Typography.weight.bold },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalCard: {
    width: '100%', maxWidth: 440, maxHeight: '85%', borderRadius: 18, borderWidth: 1, padding: 22, gap: 16,
  },
  modalTitle: { fontFamily: Typography.fontFamilyBody, fontSize: 20, fontWeight: Typography.weight.bold },
  modalScroll: { flexGrow: 0 },
  modalForm: { gap: 12 },
  inputGroup: { gap: 6 },
  inputLabel: { fontFamily: Typography.fontFamilyBody, fontSize: 13, fontWeight: Typography.weight.semiBold },
  input: {
    borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
    fontFamily: Typography.fontFamilyBody, fontSize: 14,
  },
  modalTotal: { fontFamily: Typography.fontFamilyBody, fontSize: 16, fontWeight: Typography.weight.bold, marginTop: 4 },
  errorText: { fontFamily: Typography.fontFamilyBody, fontSize: 13 },
  confirmMessage: { fontFamily: Typography.fontFamilyBody, fontSize: 15, lineHeight: 22 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalBtn: { borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center', minWidth: 92 },
  modalBtnText: { fontFamily: Typography.fontFamilyBody, fontSize: 14, fontWeight: Typography.weight.semiBold },
});
