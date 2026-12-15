import * as SQLite from 'expo-sqlite';
import { openFakeDatabase, resetDatabase } from '../../testing/fakeSqlite';
import {
  computeExpenseSummary,
  createUserBudget,
  createUserExpense,
  deleteUserBudget,
  deleteUserExpense,
  getExpenseById,
  listUserBudgets,
  listUserExpenses,
  updateUserBudget,
  updateUserExpense,
} from './expenseTrackerService';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const open = SQLite.openDatabaseAsync as jest.Mock;

beforeEach(() => {
  resetDatabase();
  open.mockReset();
  open.mockImplementation(async () => openFakeDatabase());
});

describe('expenseTrackerService — budgets', () => {
  it('creates, lists, edits, and removes a user budget', async () => {
    const created = await createUserBudget('u1', {
      title: 'Mati Beach Weekend',
      accommodation: 3000,
      food: 2000,
      activities: 1500,
      miscellaneous: 500,
    });

    let budgets = await listUserBudgets('u1');
    expect(budgets).toHaveLength(1);
    expect(budgets[0].id).toBe(created.id);
    expect(budgets[0].title).toBe('Mati Beach Weekend');

    const edited = await updateUserBudget(created.id, 'u1', {
      title: 'Mati Extended Trip',
      accommodation: 4500,
      food: 2500,
      activities: 2000,
      miscellaneous: 1000,
    });
    expect(edited.title).toBe('Mati Extended Trip');
    expect(edited.accommodation).toBe(4500);
    expect(edited.food).toBe(2500);

    budgets = await listUserBudgets('u1');
    expect(budgets).toHaveLength(1);
    expect(budgets[0].title).toBe('Mati Extended Trip');

    await deleteUserBudget(created.id, 'u1');
    expect(await listUserBudgets('u1')).toEqual([]);
  });

  it('rejects invalid budget inputs', async () => {
    await expect(
      createUserBudget('u1', { title: '   ', accommodation: 1000, food: 0, activities: 0, miscellaneous: 0 })
    ).rejects.toThrow(/name/i);

    await expect(
      createUserBudget('u1', { title: 'Zero', accommodation: 0, food: 0, activities: 0, miscellaneous: 0 })
    ).rejects.toThrow(/greater than 0/i);

    await expect(
      createUserBudget('u1', { title: 'Neg', accommodation: -100, food: 500, activities: 0, miscellaneous: 0 })
    ).rejects.toThrow(/0 or greater/i);
  });

  it('isolates budgets by user_id', async () => {
    const b1 = await createUserBudget('u1', {
      title: 'User 1 Budget',
      accommodation: 2000,
      food: 1000,
      activities: 0,
      miscellaneous: 0,
    });
    await deleteUserBudget(b1.id, 'u2');
    expect(await listUserBudgets('u1')).toHaveLength(1);
    expect(await listUserBudgets('u2')).toHaveLength(0);
  });
});

describe('expenseTrackerService — expenses & summary', () => {
  it('creates, reads, edits, and deletes expenses and updates summary', async () => {
    const budget = await createUserBudget('u1', {
      title: 'Dahican Trip',
      accommodation: 4000,
      food: 2000,
      activities: 1000,
      miscellaneous: 1000,
    });

    const exp = await createUserExpense('u1', {
      name: 'Surfboard rental',
      amount: 500,
      category: 'activities',
      date: '2026-12-15',
      description: '2 hours',
    });

    expect((await getExpenseById(exp.id, 'u1'))?.name).toBe('Surfboard rental');

    const edited = await updateUserExpense(exp.id, 'u1', {
      name: 'Surf lesson + board',
      amount: 1200,
      category: 'activities',
      date: '2026-12-15',
      description: 'With instructor',
    });
    expect(edited.amount).toBe(1200);

    const expenses = await listUserExpenses('u1');
    const summary = computeExpenseSummary(budget, expenses);
    expect(summary.estimated).toBe(8000);
    expect(summary.actual).toBe(1200);
    expect(summary.remaining).toBe(6800);
    expect(summary.remainingPct).toBe(85);
    expect(summary.isOverBudget).toBe(false);

    const actCat = summary.categories.find(c => c.key === 'activities')!;
    expect(actCat.estimated).toBe(1000);
    expect(actCat.actual).toBe(1200);
    expect(actCat.isOver).toBe(true);
    expect(actCat.pct).toBe(1);

    await deleteUserExpense(exp.id, 'u1');
    expect(await listUserExpenses('u1')).toEqual([]);
  });

  it('handles no budget gracefully without NaN', () => {
    const summary = computeExpenseSummary(null, [
      { id: 'e1', name: 'Lunch', amount: 350, category: 'food', date: '2026-12-15', description: null },
    ]);
    expect(summary.estimated).toBe(0);
    expect(summary.actual).toBe(350);
    expect(summary.remaining).toBe(-350);
    expect(summary.remainingPct).toBe(0);
    expect(summary.isOverBudget).toBe(false);
  });

  it('flags over-budget when expenses exceed budget', () => {
    const summary = computeExpenseSummary(
      {
        id: 'b1',
        user_id: 'u1',
        title: 'Day trip',
        travelers: 1,
        duration_days: 1,
        accommodation: 0,
        food: 500,
        activities: 500,
        miscellaneous: 0,
        created_at: '2026-12-15T00:00:00Z',
        updated_at: '2026-12-15T00:00:00Z',
      },
      [
        { id: 'e1', name: 'Dinner', amount: 1200, category: 'food', date: '2026-12-15', description: null },
      ]
    );
    expect(summary.estimated).toBe(1000);
    expect(summary.actual).toBe(1200);
    expect(summary.remaining).toBe(-200);
    expect(summary.remainingPct).toBe(0);
    expect(summary.isOverBudget).toBe(true);
  });
});
