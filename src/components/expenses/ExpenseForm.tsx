import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Users,
  User,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Expense,
  ExpenseCategory,
  PaymentMethod,
  PersonId,
  SplitType,
} from '../../types/models';
import {
  calculateEqualSplit,
  calculatePercentageSplit,
  calculateSharesSplit,
  validateExpensePayersAndSplits,
} from '../../utils/calculations';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  todayISO,
} from '../../utils/constants';
import {
  formatPaise,
  paiseToRupeeInput,
  parseRupeesToPaise,
} from '../../utils/currency';
import { AvatarBadge } from '../ui/AvatarBadge';

interface ExpenseFormProps {
  editingExpense?: Expense | null;
  onDone: () => void;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({
  editingExpense,
  onDone,
}) => {
  const { activeProfile, friends, groups, addOrUpdateExpense } = useApp();

  const allPeople = useMemo(() => {
    if (!activeProfile) return [];
    return [
      {
        id: 'me' as PersonId,
        name: `${activeProfile.name} (Me)`,
        shortName: 'Me',
        avatar: activeProfile.avatar,
        color: activeProfile.color,
      },
      ...friends.map((f) => ({
        id: f.id as PersonId,
        name: f.name,
        shortName: f.name,
        avatar: f.avatar,
        color: f.color,
      })),
    ];
  }, [activeProfile, friends]);

  const [title, setTitle] = useState(editingExpense?.title ?? '');
  const [amountInput, setAmountInput] = useState(
    editingExpense ? paiseToRupeeInput(editingExpense.amountPaise) : ''
  );
  const [date, setDate] = useState(editingExpense?.date ?? todayISO());
  const [category, setCategory] = useState<ExpenseCategory>(
    editingExpense?.category ?? 'Food'
  );
  const [groupId, setGroupId] = useState<string>(editingExpense?.groupId ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingExpense?.paymentMethod ?? 'UPI'
  );
  const [note, setNote] = useState(editingExpense?.note ?? '');
  const [isPersonal, setIsPersonal] = useState<boolean>(
    editingExpense?.isPersonal ?? false
  );

  // Payers state: map personId -> rupee string
  const [multiPayer, setMultiPayer] = useState<boolean>(
    (editingExpense?.payers.filter((p) => p.amountPaise > 0).length ?? 0) > 1
  );
  const [singlePayerId, setSinglePayerId] = useState<PersonId>(
    editingExpense?.payers.find((p) => p.amountPaise > 0)?.personId ?? 'me'
  );
  const [payerInputs, setPayerInputs] = useState<Record<PersonId, string>>(() => {
    const map: Record<PersonId, string> = {};
    if (editingExpense) {
      for (const p of editingExpense.payers) {
        map[p.personId] = paiseToRupeeInput(p.amountPaise);
      }
    }
    return map;
  });

  // Split state
  const [splitType, setSplitType] = useState<SplitType>(
    editingExpense?.splitType ?? 'equal'
  );
  const [selectedSplitIds, setSelectedSplitIds] = useState<PersonId[]>(() => {
    if (editingExpense) {
      return editingExpense.splits.map((s) => s.personId);
    }
    return ['me'];
  });
  const [exactInputs, setExactInputs] = useState<Record<PersonId, string>>(() => {
    const map: Record<PersonId, string> = {};
    if (editingExpense && editingExpense.splitType === 'exact') {
      for (const s of editingExpense.splits) {
        map[s.personId] = paiseToRupeeInput(s.amountPaise);
      }
    }
    return map;
  });
  const [percentInputs, setPercentInputs] = useState<Record<PersonId, string>>(
    () => {
      const map: Record<PersonId, string> = {};
      if (editingExpense && editingExpense.splitType === 'percentage') {
        for (const s of editingExpense.splits) {
          map[s.personId] = String(s.rawValue ?? 0);
        }
      }
      return map;
    }
  );
  const [shareInputs, setShareInputs] = useState<Record<PersonId, string>>(() => {
    const map: Record<PersonId, string> = {};
    if (editingExpense && editingExpense.splitType === 'shares') {
      for (const s of editingExpense.splits) {
        map[s.personId] = String(s.rawValue ?? 1);
      }
    }
    return map;
  });

  const totalPaise = useMemo(() => parseRupeesToPaise(amountInput), [amountInput]);

  // When group changes (and not editing initial load), pre-select group members
  const handleGroupChange = (newGroupId: string) => {
    setGroupId(newGroupId);
    if (newGroupId) {
      setIsPersonal(false);
      const grp = groups.find((g) => g.id === newGroupId);
      if (grp && grp.memberIds.length > 0) {
        setSelectedSplitIds(grp.memberIds);
      }
    }
  };

  // When Personal toggle changes
  useEffect(() => {
    if (isPersonal) {
      setGroupId('');
      setMultiPayer(false);
      setSinglePayerId('me');
      setSelectedSplitIds(['me']);
      setSplitType('equal');
    }
  }, [isPersonal]);

  const toggleSplitPerson = (id: PersonId) => {
    if (isPersonal) return;
    setSelectedSplitIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const computedPayers = useMemo(() => {
    if (isPersonal) {
      return [{ personId: 'me' as PersonId, amountPaise: totalPaise }];
    }
    if (!multiPayer) {
      return [{ personId: singlePayerId, amountPaise: totalPaise }];
    }
    return allPeople
      .map((p) => ({
        personId: p.id,
        amountPaise: parseRupeesToPaise(payerInputs[p.id] ?? ''),
      }))
      .filter((p) => p.amountPaise > 0);
  }, [isPersonal, multiPayer, singlePayerId, totalPaise, allPeople, payerInputs]);

  const computedSplits = useMemo(() => {
    if (isPersonal) {
      return [{ personId: 'me' as PersonId, amountPaise: totalPaise }];
    }
    if (splitType === 'equal') {
      return calculateEqualSplit(totalPaise, selectedSplitIds);
    }
    if (splitType === 'exact') {
      return selectedSplitIds.map((id) => ({
        personId: id,
        amountPaise: parseRupeesToPaise(exactInputs[id] ?? ''),
      }));
    }
    if (splitType === 'percentage') {
      return calculatePercentageSplit(
        totalPaise,
        selectedSplitIds.map((id) => ({
          personId: id,
          percent: parseFloat(percentInputs[id] ?? '0') || 0,
        }))
      );
    }
    return calculateSharesSplit(
      totalPaise,
      selectedSplitIds.map((id) => ({
        personId: id,
        shares: parseFloat(shareInputs[id] ?? '1') || 0,
      }))
    );
  }, [
    isPersonal,
    splitType,
    totalPaise,
    selectedSplitIds,
    exactInputs,
    percentInputs,
    shareInputs,
  ]);

  const validation = useMemo(() => {
    const base = validateExpensePayersAndSplits(
      totalPaise,
      computedPayers,
      computedSplits
    );
    const extraErrors = [...base.errors];
    if (!isPersonal && splitType === 'percentage' && selectedSplitIds.length > 0) {
      const pctSum = selectedSplitIds.reduce(
        (acc, id) => acc + (parseFloat(percentInputs[id] ?? '0') || 0),
        0
      );
      if (Math.abs(pctSum - 100) > 0.01) {
        extraErrors.push(`Percentages sum to ${pctSum.toFixed(1)}% (must be 100%).`);
      }
    }
    if (!title.trim()) {
      extraErrors.unshift('Please enter a title.');
    }
    return {
      ...base,
      valid: extraErrors.length === 0,
      errors: extraErrors,
    };
  }, [
    totalPaise,
    computedPayers,
    computedSplits,
    isPersonal,
    splitType,
    selectedSplitIds,
    percentInputs,
    title,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile || !validation.valid) return;

    const now = new Date().toISOString();
    const expense: Expense = {
      id: editingExpense?.id ?? crypto.randomUUID(),
      profileId: activeProfile.id,
      title: title.trim(),
      amountPaise: totalPaise,
      date,
      category,
      groupId: groupId || undefined,
      paymentMethod,
      note: note.trim() || undefined,
      isPersonal,
      payers: computedPayers,
      splitType: isPersonal ? 'equal' : splitType,
      splits: computedSplits,
      createdAt: editingExpense?.createdAt ?? now,
      updatedAt: now,
    };

    await addOrUpdateExpense(expense, Boolean(editingExpense));
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {editingExpense ? 'Edit Expense' : 'Add Expense'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stored in exact paise — no rounding surprises
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsPersonal((v) => !v)}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            isPersonal
              ? 'border-teal-600 bg-teal-50 text-teal-700 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-300'
              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          {isPersonal ? (
            <>
              <User className="h-3.5 w-3.5" /> Personal
            </>
          ) : (
            <>
              <Users className="h-3.5 w-3.5" /> Shared / Split
            </>
          )}
        </button>
      </div>

      {/* Main Details Card */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div>
          <label
            htmlFor="exp-title"
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Title
          </label>
          <input
            id="exp-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Dinner at Mainland China"
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="exp-amount"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              Amount (₹)
            </label>
            <input
              id="exp-amount"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0.00"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-semibold text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              required
            />
          </div>

          <div>
            <label
              htmlFor="exp-date"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              Date
            </label>
            <input
              id="exp-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="exp-cat"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              Category
            </label>
            <select
              id="exp-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.emoji} {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="exp-method"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              Payment Method
            </label>
            <select
              id="exp-method"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as PaymentMethod)
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {!isPersonal && (
            <div>
              <label
                htmlFor="exp-group"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Group (Optional)
              </label>
              <select
                id="exp-group"
                value={groupId}
                onChange={(e) => handleGroupChange(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="">No Group</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="exp-note"
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Note (Optional)
          </label>
          <input
            id="exp-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Any extra details..."
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Paid By & Split Between */}
      {!isPersonal && (
        <>
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Paid By
              </h3>
              <button
                type="button"
                onClick={() => setMultiPayer((v) => !v)}
                className="text-xs font-semibold text-teal-600 hover:underline dark:text-teal-400"
              >
                {multiPayer ? 'Switch to single payer' : 'Multiple payers?'}
              </button>
            </div>

            {!multiPayer ? (
              <div className="flex flex-wrap gap-2">
                {allPeople.map((p) => {
                  const selected = singlePayerId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSinglePayerId(p.id)}
                      className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-medium transition ${
                        selected
                          ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <AvatarBadge avatar={p.avatar} color={p.color} size="sm" />
                      {p.shortName}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {allPeople.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-2 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex items-center gap-2">
                      <AvatarBadge avatar={p.avatar} color={p.color} size="sm" />
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        {p.shortName}
                      </span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="₹0"
                      value={payerInputs[p.id] ?? ''}
                      onChange={(e) =>
                        setPayerInputs((prev) => ({
                          ...prev,
                          [p.id]: e.target.value,
                        }))
                      }
                      className="min-h-10 w-28 rounded-lg border border-slate-300 bg-white px-2.5 text-right text-sm font-medium dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Split Between
              </h3>
              <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {(['equal', 'exact', 'percentage', 'shares'] as SplitType[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSplitType(t)}
                      className={`min-h-8 rounded-lg px-2.5 text-xs font-semibold capitalize transition ${
                        splitType === t
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-2">
              {allPeople.map((p) => {
                const checked = selectedSplitIds.includes(p.id);
                const splitItem = computedSplits.find((s) => s.personId === p.id);
                return (
                  <div
                    key={p.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-2.5 transition ${
                      checked
                        ? 'border-teal-500/50 bg-teal-50/40 dark:bg-teal-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSplitPerson(p.id)}
                        className="h-4 w-4 accent-teal-600"
                      />
                      <AvatarBadge avatar={p.avatar} color={p.color} size="sm" />
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        {p.shortName}
                      </span>
                    </label>

                    {checked && (
                      <div className="flex items-center gap-2">
                        {splitType === 'exact' && (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            placeholder="₹0"
                            value={exactInputs[p.id] ?? ''}
                            onChange={(e) =>
                              setExactInputs((prev) => ({
                                ...prev,
                                [p.id]: e.target.value,
                              }))
                            }
                            className="min-h-9 w-24 rounded-lg border border-slate-300 bg-white px-2 text-right text-sm dark:border-slate-700 dark:bg-slate-900"
                          />
                        )}
                        {splitType === 'percentage' && (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              inputMode="decimal"
                              placeholder="0"
                              value={percentInputs[p.id] ?? ''}
                              onChange={(e) =>
                                setPercentInputs((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              className="min-h-9 w-20 rounded-lg border border-slate-300 bg-white px-2 text-right text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                            <span className="text-xs text-slate-500">%</span>
                          </div>
                        )}
                        {splitType === 'shares' && (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              inputMode="decimal"
                              placeholder="1"
                              value={shareInputs[p.id] ?? '1'}
                              onChange={(e) =>
                                setShareInputs((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              className="min-h-9 w-16 rounded-lg border border-slate-300 bg-white px-2 text-right text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                            <span className="text-xs text-slate-500">sh</span>
                          </div>
                        )}
                        <span className="min-w-18 text-right text-sm font-semibold text-slate-700 dark:text-slate-300">
                          {formatPaise(splitItem?.amountPaise ?? 0)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {allPeople.length === 1 && (
              <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                Add friends in the Profile tab to split bills with them.
              </p>
            )}
          </div>
        </>
      )}

      {/* Validation Status */}
      <div
        className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-sm ${
          validation.valid
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
            : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
        }`}
      >
        {validation.valid ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div className="flex-1 space-y-1">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
            <span>Total: {formatPaise(totalPaise)}</span>
            <span>Paid: {formatPaise(validation.payerSum)}</span>
            <span>Split: {formatPaise(validation.splitSum)}</span>
          </div>
          {!validation.valid && (
            <ul className="list-disc pl-4 text-xs">
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onDone}
          className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!validation.valid}
          className="min-h-12 flex-2 rounded-xl bg-teal-600 px-6 font-semibold text-white shadow-sm hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {editingExpense ? 'Save Changes' : 'Save Expense'}
        </button>
      </div>
    </form>
  );
};
