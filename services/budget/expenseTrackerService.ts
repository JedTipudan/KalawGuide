import { getDatabase } from '../../database/migrations/init';
import { ExpenseCategory } from '../../types';
import { generateId, now, safeNumber } from '../../utils/helpers';
import { calculateBudget, calculateTotalExpenses } from './budgetService';

export interface BudgetPlanRow {
  id: string;
  user_id: string;
  title: string;
  travelers: number;
  duration_days: number;
  accommodation: number;
  food: number;
  activities: number;
  miscellaneous: number;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  name: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  description: string | null;
}

export interface BudgetInput {
  title: string;
  accommodation: number;
  food: number;
  activities: number;
  miscellaneous: number;
}

export interface ExpenseInput {
  name: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  description?: string | null;
}

export interface CategoryComparison {
  key: ExpenseCategory;
  label: string;
  estimated: number;
  actual: number;
  pct: number;
  isOver: boolean;
}

export interface ExpenseTrackerSummary {
  estimated: number;
  actual: number;
  remaining: number;
  remainingPct: number;
  isOverBudget: boolean;
  categories: CategoryComparison[];
}

export function validateBudgetInput(input: BudgetInput): string | null {
  if (!input.title.trim()) return 'Budget name is required.';
  const values = [input.accommodation, input.food, input.activities, input.miscellaneous];
  if (values.some(v => !isFinite(v) || v < 0)) {
    return 'Budget amounts must be 0 or greater.';
  }
  if (values.reduce((sum, v) => sum + v, 0) <= 0) {
    return 'Enter at least one budget amount greater than 0.';
  }
  return null;
}

export function validateExpenseInput(input: ExpenseInput): string | null {
  if (!input.name.trim()) return 'Expense name is required.';
  if (!isFinite(input.amount) || input.amount <= 0) {
    return 'Enter a valid amount greater than 0.';
  }
  if (!input.date.trim()) return 'Date is required.';
  return null;
}

export function getBudgetBreakdown(budget: BudgetPlanRow) {
  return calculateBudget({
    travelers: budget.travelers,
    durationDays: budget.duration_days,
    accommodation: budget.accommodation,
    food: budget.food,
    activities: budget.activities,
    miscellaneous: budget.miscellaneous,
  });
}

export function computeExpenseSummary(
  budget: BudgetPlanRow | null,
  expenses: ExpenseRow[]
): ExpenseTrackerSummary {
  const breakdown = budget
    ? getBudgetBreakdown(budget)
    : { accommodation: 0, food: 0, activities: 0, miscellaneous: 0, total: 0, perPerson: 0 };

  const estimated = breakdown.total;
  const actual = calculateTotalExpenses(expenses);
  const remaining = estimated - actual;
  const isOverBudget = estimated > 0 && actual > estimated;
  const remainingPct =
    estimated > 0 ? Math.max(0, Math.round((Math.max(0, remaining) / estimated) * 100)) : 0;

  const definitions: { key: ExpenseCategory; label: string; estimated: number }[] = [
    { key: 'accommodation', label: 'Accommodation', estimated: breakdown.accommodation },
    { key: 'food', label: 'Food', estimated: breakdown.food },
    { key: 'activities', label: 'Activities', estimated: breakdown.activities },
    { key: 'shopping', label: 'Shopping', estimated: 0 },
    { key: 'other', label: 'Other', estimated: breakdown.miscellaneous },
  ];

  const categories: CategoryComparison[] = definitions.map(cat => {
    const catActual = expenses
      .filter(e => e.category === cat.key)
      .reduce((sum, e) => sum + safeNumber(e.amount), 0);
    const pct = cat.estimated > 0 ? Math.min(1, catActual / cat.estimated) : catActual > 0 ? 1 : 0;
    const isOver = cat.estimated > 0 ? catActual > cat.estimated : catActual > 0;
    return {
      key: cat.key,
      label: cat.label,
      estimated: cat.estimated,
      actual: catActual,
      pct,
      isOver,
    };
  });

  return { estimated, actual, remaining, remainingPct, isOverBudget, categories };
}

export async function listUserBudgets(userId: string): Promise<BudgetPlanRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<BudgetPlanRow>(
    `SELECT id, user_id, title, travelers, duration_days, accommodation, food, activities, miscellaneous, created_at, updated_at
     FROM budget_plans
     WHERE user_id = ?
     ORDER BY updated_at DESC, created_at DESC`,
    [userId]
  );
}

export async function createUserBudget(userId: string, input: BudgetInput): Promise<BudgetPlanRow> {
  const err = validateBudgetInput(input);
  if (err) throw new Error(err);

  const db = await getDatabase();
  const id = generateId();
  const ts = now();
  const title = input.title.trim();

  await db.runAsync(
    `INSERT INTO budget_plans (
       id, user_id, title, travelers, duration_days,
       accommodation, food, activities, miscellaneous, created_at, updated_at
     ) VALUES (?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?)`,
    [id, userId, title, input.accommodation, input.food, input.activities, input.miscellaneous, ts, ts]
  );

  return {
    id,
    user_id: userId,
    title,
    travelers: 1,
    duration_days: 1,
    accommodation: input.accommodation,
    food: input.food,
    activities: input.activities,
    miscellaneous: input.miscellaneous,
    created_at: ts,
    updated_at: ts,
  };
}

export async function updateUserBudget(
  id: string,
  userId: string,
  input: BudgetInput
): Promise<BudgetPlanRow> {
  const err = validateBudgetInput(input);
  if (err) throw new Error(err);

  const db = await getDatabase();
  const ts = now();
  const title = input.title.trim();

  await db.runAsync(
    `UPDATE budget_plans
     SET title = ?, travelers = 1, duration_days = 1,
         accommodation = ?, food = ?, activities = ?, miscellaneous = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [title, input.accommodation, input.food, input.activities, input.miscellaneous, ts, id, userId]
  );

  const updated = await db.getFirstAsync<BudgetPlanRow>(
    `SELECT id, user_id, title, travelers, duration_days, accommodation, food, activities, miscellaneous, created_at, updated_at
     FROM budget_plans
     WHERE id = ? AND user_id = ?`,
    [id, userId]
  );
  if (!updated) throw new Error('Budget plan not found.');
  return updated;
}

export async function deleteUserBudget(id: string, userId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM budget_plans WHERE id = ? AND user_id = ?', [id, userId]);
}

export async function listUserExpenses(userId: string): Promise<ExpenseRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<ExpenseRow>(
    `SELECT id, name, amount, category, date, description
     FROM expenses
     WHERE user_id = ?
     ORDER BY date DESC, created_at DESC`,
    [userId]
  );
}

export async function getExpenseById(id: string, userId: string): Promise<ExpenseRow | null> {
  const db = await getDatabase();
  return db.getFirstAsync<ExpenseRow>(
    `SELECT id, name, amount, category, date, description
     FROM expenses
     WHERE id = ? AND user_id = ?`,
    [id, userId]
  );
}

export async function createUserExpense(userId: string, input: ExpenseInput): Promise<ExpenseRow> {
  const err = validateExpenseInput(input);
  if (err) throw new Error(err);

  const db = await getDatabase();
  const id = generateId();
  const ts = now();
  const name = input.name.trim();
  const description = input.description?.trim() || null;

  await db.runAsync(
    `INSERT INTO expenses (id, user_id, name, amount, category, date, description, created_at, updated_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'local_only')`,
    [id, userId, name, input.amount, input.category, input.date.trim(), description, ts, ts]
  );

  return { id, name, amount: input.amount, category: input.category, date: input.date.trim(), description };
}

export async function updateUserExpense(
  id: string,
  userId: string,
  input: ExpenseInput
): Promise<ExpenseRow> {
  const err = validateExpenseInput(input);
  if (err) throw new Error(err);

  const db = await getDatabase();
  const ts = now();
  const name = input.name.trim();
  const description = input.description?.trim() || null;

  await db.runAsync(
    `UPDATE expenses
     SET name = ?, amount = ?, category = ?, date = ?, description = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [name, input.amount, input.category, input.date.trim(), description, ts, id, userId]
  );

  const updated = await getExpenseById(id, userId);
  if (!updated) throw new Error('Expense not found.');
  return updated;
}

export async function deleteUserExpense(id: string, userId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM expenses WHERE id = ? AND user_id = ?', [id, userId]);
}
