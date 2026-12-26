import {
  Expense,
  HistoryFilters,
  PersonId,
  PersonSummary,
  PayerShare,
  Settlement,
  SettlementSuggestion,
  SplitShare,
} from '../types/models';

export function calculateEqualSplit(
  totalPaise: number,
  personIds: PersonId[]
): SplitShare[] {
  if (personIds.length === 0 || totalPaise <= 0) {
    return personIds.map((personId) => ({ personId, amountPaise: 0 }));
  }
  const n = personIds.length;
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise % n;
  return personIds.map((personId, idx) => ({
    personId,
    amountPaise: base + (idx < remainder ? 1 : 0),
  }));
}

export function calculatePercentageSplit(
  totalPaise: number,
  entries: { personId: PersonId; percent: number }[]
): SplitShare[] {
  if (entries.length === 0) return [];
  const rawShares = entries.map((e) => ({
    personId: e.personId,
    rawValue: e.percent,
    exact: (totalPaise * e.percent) / 100,
  }));
  const floored = rawShares.map((r) => ({
    personId: r.personId,
    rawValue: r.rawValue,
    amountPaise: Math.floor(r.exact),
    frac: r.exact - Math.floor(r.exact),
  }));

  const totalPercent = entries.reduce((acc, e) => acc + e.percent, 0);
  if (Math.abs(totalPercent - 100) < 0.001 && totalPaise > 0) {
    let diff = totalPaise - floored.reduce((acc, r) => acc + r.amountPaise, 0);
    const byFrac = [...floored].sort((a, b) => b.frac - a.frac);
    let i = 0;
    while (diff > 0 && i < byFrac.length) {
      byFrac[i].amountPaise += 1;
      diff -= 1;
      i += 1;
    }
  }

  return floored.map(({ personId, amountPaise, rawValue }) => ({
    personId,
    amountPaise,
    rawValue,
  }));
}

export function calculateSharesSplit(
  totalPaise: number,
  entries: { personId: PersonId; shares: number }[]
): SplitShare[] {
  if (entries.length === 0) return [];
  const totalShares = entries.reduce((acc, e) => acc + Math.max(0, e.shares), 0);
  if (totalShares <= 0 || totalPaise <= 0) {
    return entries.map((e) => ({
      personId: e.personId,
      amountPaise: 0,
      rawValue: e.shares,
    }));
  }

  const floored = entries.map((e) => {
    const share = Math.max(0, e.shares);
    const exact = (totalPaise * share) / totalShares;
    return {
      personId: e.personId,
      rawValue: share,
      amountPaise: Math.floor(exact),
      frac: exact - Math.floor(exact),
    };
  });

  let diff = totalPaise - floored.reduce((acc, r) => acc + r.amountPaise, 0);
  const byFrac = [...floored]
    .filter((r) => r.rawValue > 0)
    .sort((a, b) => b.frac - a.frac);
  let i = 0;
  while (diff > 0 && byFrac.length > 0) {
    byFrac[i % byFrac.length].amountPaise += 1;
    diff -= 1;
    i += 1;
  }

  return floored.map(({ personId, amountPaise, rawValue }) => ({
    personId,
    amountPaise,
    rawValue,
  }));
}

export function validateExpensePayersAndSplits(
  totalPaise: number,
  payers: PayerShare[],
  splits: SplitShare[]
): {
  valid: boolean;
  payerSum: number;
  splitSum: number;
  errors: string[];
} {
  const errors: string[] = [];
  if (!Number.isInteger(totalPaise) || totalPaise <= 0) {
    errors.push('Total amount must be greater than ₹0.');
  }

  const activePayers = payers.filter((p) => p.amountPaise > 0);
  if (activePayers.length === 0) {
    errors.push('Select at least one payer with an amount > ₹0.');
  }
  if (payers.some((p) => p.amountPaise < 0)) {
    errors.push('Payer amounts cannot be negative.');
  }

  if (splits.length === 0) {
    errors.push('Select at least one person to split between.');
  }
  if (splits.some((s) => s.amountPaise < 0)) {
    errors.push('Split amounts cannot be negative.');
  }

  const payerSum = payers.reduce((acc, p) => acc + p.amountPaise, 0);
  const splitSum = splits.reduce((acc, s) => acc + s.amountPaise, 0);

  if (totalPaise > 0 && payerSum !== totalPaise) {
    errors.push('Payer amounts must equal the total expense.');
  }
  if (totalPaise > 0 && splitSum !== totalPaise) {
    errors.push('Split amounts must equal the total expense.');
  }

  return {
    valid: errors.length === 0,
    payerSum,
    splitSum,
    errors,
  };
}

export function filterExpenses(
  expenses: Expense[],
  filters: HistoryFilters
): Expense[] {
  const searchLower = filters.search.trim().toLowerCase();

  return expenses.filter((exp) => {
    if (filters.personId !== 'all') {
      const involvedAsPayer = exp.payers.some(
        (p) => p.personId === filters.personId && p.amountPaise > 0
      );
      const involvedAsSplit = exp.splits.some(
        (s) => s.personId === filters.personId && s.amountPaise > 0
      );
      if (!involvedAsPayer && !involvedAsSplit) return false;
    }

    if (filters.groupId === 'none') {
      if (exp.groupId) return false;
    } else if (filters.groupId !== 'all') {
      if (exp.groupId !== filters.groupId) return false;
    }

    if (filters.category !== 'all' && exp.category !== filters.category) {
      return false;
    }

    if (filters.month !== 'all' && !exp.date.startsWith(filters.month)) {
      return false;
    }

    if (filters.dateFrom && exp.date < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && exp.date > filters.dateTo) {
      return false;
    }

    if (searchLower) {
      const inTitle = exp.title.toLowerCase().includes(searchLower);
      const inNote = (exp.note ?? '').toLowerCase().includes(searchLower);
      if (!inTitle && !inNote) return false;
    }

    return true;
  });
}

export function filterSettlements(
  settlements: Settlement[],
  filters: HistoryFilters
): Settlement[] {
  // Settlements do not belong to an expense category; hide them if a specific category is chosen.
  if (filters.category !== 'all') return [];

  const searchLower = filters.search.trim().toLowerCase();

  return settlements.filter((s) => {
    if (filters.personId !== 'all') {
      if (
        s.fromPersonId !== filters.personId &&
        s.toPersonId !== filters.personId
      ) {
        return false;
      }
    }

    if (filters.groupId === 'none') {
      if (s.groupId) return false;
    } else if (filters.groupId !== 'all') {
      if (s.groupId !== filters.groupId) return false;
    }

    if (filters.month !== 'all' && !s.date.startsWith(filters.month)) {
      return false;
    }

    if (filters.dateFrom && s.date < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && s.date > filters.dateTo) {
      return false;
    }

    if (searchLower) {
      const note = (s.note ?? 'settlement').toLowerCase();
      if (!note.includes(searchLower) && !'settlement'.includes(searchLower)) {
        return false;
      }
    }

    return true;
  });
}

export function computePersonSummaries(
  expenses: Expense[],
  settlements: Settlement[],
  personIds: PersonId[]
): PersonSummary[] {
  const map = new Map<
    PersonId,
    { paid: number; share: number; settledPaid: number; settledReceived: number }
  >();

  for (const id of personIds) {
    map.set(id, { paid: 0, share: 0, settledPaid: 0, settledReceived: 0 });
  }

  const ensure = (id: PersonId) => {
    let entry = map.get(id);
    if (!entry) {
      entry = { paid: 0, share: 0, settledPaid: 0, settledReceived: 0 };
      map.set(id, entry);
    }
    return entry;
  };

  for (const exp of expenses) {
    for (const p of exp.payers) {
      ensure(p.personId).paid += p.amountPaise;
    }
    for (const s of exp.splits) {
      ensure(s.personId).share += s.amountPaise;
    }
  }

  for (const st of settlements) {
    ensure(st.fromPersonId).settledPaid += st.amountPaise;
    ensure(st.toPersonId).settledReceived += st.amountPaise;
  }

  const result: PersonSummary[] = [];
  for (const [personId, v] of map.entries()) {
    const balancePaise =
      v.paid - v.share + v.settledPaid - v.settledReceived;
    result.push({
      personId,
      totalPaidPaise: v.paid,
      totalSharePaise: v.share,
      balancePaise,
    });
  }

  return result;
}

/**
 * Greedy debt simplification: matches largest debtor with largest creditor
 * to minimize the total number of settlement payments.
 */
export function simplifyDebts(
  summaries: PersonSummary[]
): SettlementSuggestion[] {
  const creditors = summaries
    .filter((s) => s.balancePaise > 0)
    .map((s) => ({ personId: s.personId, amount: s.balancePaise }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = summaries
    .filter((s) => s.balancePaise < 0)
    .map((s) => ({ personId: s.personId, amount: Math.abs(s.balancePaise) }))
    .sort((a, b) => b.amount - a.amount);

  const suggestions: SettlementSuggestion[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transfer = Math.min(debtor.amount, creditor.amount);

    if (transfer > 0) {
      suggestions.push({
        fromPersonId: debtor.personId,
        toPersonId: creditor.personId,
        amountPaise: transfer,
      });
    }

    debtor.amount -= transfer;
    creditor.amount -= transfer;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return suggestions;
}
