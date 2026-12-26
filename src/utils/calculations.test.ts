import { describe, expect, it } from 'vitest';
import { Expense, Settlement } from '../types/models';
import {
  calculateEqualSplit,
  calculatePercentageSplit,
  calculateSharesSplit,
  computePersonSummaries,
  simplifyDebts,
  validateExpensePayersAndSplits,
} from './calculations';
import { formatPaise, parseRupeesToPaise } from './currency';
import { isFriendUsedInRecords, validateBackupPayload } from './backup';

describe('Currency & Paise Helpers', () => {
  it('parses rupees to exact integer paise without float drift', () => {
    expect(parseRupeesToPaise('19.99')).toBe(1999);
    expect(parseRupeesToPaise('₹1,200.50')).toBe(120050);
    expect(parseRupeesToPaise(400)).toBe(40000);
  });

  it('formats paise in Indian Rupee format', () => {
    expect(formatPaise(90000)).toBe('₹900');
    expect(formatPaise(123456)).toBe('₹1,234.56');
    expect(formatPaise(-50000)).toBe('-₹500');
  });
});

describe('Split Calculations', () => {
  it('distributes equal split remainder paise cleanly', () => {
    const splits = calculateEqualSplit(10000, ['me', 'amit', 'ravi']);
    expect(splits.map((s) => s.amountPaise)).toEqual([3334, 3333, 3333]);
    expect(splits.reduce((a, b) => a + b.amountPaise, 0)).toBe(10000);
  });

  it('calculates percentage splits summing to total', () => {
    const splits = calculatePercentageSplit(10000, [
      { personId: 'me', percent: 50 },
      { personId: 'amit', percent: 33.33 },
      { personId: 'ravi', percent: 16.67 },
    ]);
    expect(splits.reduce((a, b) => a + b.amountPaise, 0)).toBe(10000);
  });

  it('calculates shares splits summing to total', () => {
    const splits = calculateSharesSplit(10000, [
      { personId: 'me', shares: 2 },
      { personId: 'amit', shares: 1 },
      { personId: 'ravi', shares: 1 },
    ]);
    expect(splits.map((s) => s.amountPaise)).toEqual([5000, 2500, 2500]);
  });

  it('validates that payers and splits both match total', () => {
    const bad = validateExpensePayersAndSplits(
      120000,
      [{ personId: 'me', amountPaise: 90000 }],
      calculateEqualSplit(120000, ['me', 'amit', 'ravi'])
    );
    expect(bad.valid).toBe(false);

    const good = validateExpensePayersAndSplits(
      120000,
      [
        { personId: 'me', amountPaise: 90000 },
        { personId: 'amit', amountPaise: 30000 },
      ],
      calculateEqualSplit(120000, ['me', 'amit', 'ravi'])
    );
    expect(good.valid).toBe(true);
  });
});

describe('Acceptance Test & Settlements', () => {
  const acceptanceExpense: Expense = {
    id: 'exp-1',
    profileId: 'prof-1',
    title: 'Team Lunch',
    amountPaise: 120000,
    date: '2026-12-26',
    category: 'Food',
    paymentMethod: 'UPI',
    isPersonal: false,
    payers: [
      { personId: 'me', amountPaise: 90000 },
      { personId: 'amit', amountPaise: 30000 },
    ],
    splitType: 'equal',
    splits: calculateEqualSplit(120000, ['me', 'amit', 'ravi']),
    createdAt: '2026-12-26T10:00:00Z',
    updatedAt: '2026-12-26T10:00:00Z',
  };

  it('matches the acceptance test: Me ₹900, Amit ₹300, Ravi ₹0 -> +₹500, -₹100, -₹400', () => {
    const summaries = computePersonSummaries(
      [acceptanceExpense],
      [],
      ['me', 'amit', 'ravi']
    );

    const me = summaries.find((s) => s.personId === 'me')!;
    const amit = summaries.find((s) => s.personId === 'amit')!;
    const ravi = summaries.find((s) => s.personId === 'ravi')!;

    expect(me).toEqual({
      personId: 'me',
      totalPaidPaise: 90000,
      totalSharePaise: 40000,
      balancePaise: 50000,
    });
    expect(amit).toEqual({
      personId: 'amit',
      totalPaidPaise: 30000,
      totalSharePaise: 40000,
      balancePaise: -10000,
    });
    expect(ravi).toEqual({
      personId: 'ravi',
      totalPaidPaise: 0,
      totalSharePaise: 40000,
      balancePaise: -40000,
    });

    const suggestions = simplifyDebts(summaries);
    expect(suggestions).toEqual([
      { fromPersonId: 'ravi', toPersonId: 'me', amountPaise: 40000 },
      { fromPersonId: 'amit', toPersonId: 'me', amountPaise: 10000 },
    ]);
  });

  it('applies partial and full settlements without changing paid/share totals', () => {
    const partialSettlement: Settlement = {
      id: 'st-1',
      profileId: 'prof-1',
      fromPersonId: 'ravi',
      toPersonId: 'me',
      amountPaise: 25000, // ₹250 partial
      date: '2026-12-26',
      paymentMethod: 'UPI',
      createdAt: '2026-12-26T12:00:00Z',
    };

    const summaries = computePersonSummaries(
      [acceptanceExpense],
      [partialSettlement],
      ['me', 'amit', 'ravi']
    );

    const me = summaries.find((s) => s.personId === 'me')!;
    const ravi = summaries.find((s) => s.personId === 'ravi')!;

    // Paid & Share remain untouched by settlement
    expect(me.totalPaidPaise).toBe(90000);
    expect(me.totalSharePaise).toBe(40000);
    expect(me.balancePaise).toBe(25000); // Receives remaining ₹250

    expect(ravi.totalPaidPaise).toBe(0);
    expect(ravi.totalSharePaise).toBe(40000);
    expect(ravi.balancePaise).toBe(-15000); // Owes remaining ₹150
  });
});

describe('Safety & Validation', () => {
  it('blocks deleting a friend used in existing expenses', () => {
    const exp: Expense = {
      id: 'e1',
      profileId: 'p1',
      title: 'Coffee',
      amountPaise: 20000,
      date: '2026-12-26',
      category: 'Food',
      paymentMethod: 'Cash',
      isPersonal: false,
      payers: [{ personId: 'me', amountPaise: 20000 }],
      splitType: 'equal',
      splits: [
        { personId: 'me', amountPaise: 10000 },
        { personId: 'amit', amountPaise: 10000 },
      ],
      createdAt: '2026-12-26T10:00:00Z',
      updatedAt: '2026-12-26T10:00:00Z',
    };

    expect(isFriendUsedInRecords('amit', [exp], [], []).used).toBe(true);
    expect(isFriendUsedInRecords('unused', [exp], [], []).used).toBe(false);
  });

  it('rejects malformed backup JSON', () => {
    expect(validateBackupPayload({}).valid).toBe(false);
    expect(validateBackupPayload({ app: 'Other', version: 1 }).valid).toBe(false);
  });
});
