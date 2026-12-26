import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Edit2,
  Filter,
  HandCoins,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Expense,
  ExpenseCategory,
  HistoryFilters,
  PersonId,
  Settlement,
} from '../../types/models';
import {
  computePersonSummaries,
  filterExpenses,
  filterSettlements,
} from '../../utils/calculations';
import { EXPENSE_CATEGORIES, getCategoryMeta } from '../../utils/constants';
import { formatPaise } from '../../utils/currency';
import { getShortPersonName } from '../../utils/export';
import { AvatarBadge } from '../ui/AvatarBadge';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface HistoryViewProps {
  onEditExpense: (expense: Expense) => void;
}

const DEFAULT_FILTERS: HistoryFilters = {
  personId: 'all',
  groupId: 'all',
  category: 'all',
  month: 'all',
  dateFrom: '',
  dateTo: '',
  search: '',
};

type TimelineItem =
  | { kind: 'expense'; date: string; createdAt: string; data: Expense }
  | { kind: 'settlement'; date: string; createdAt: string; data: Settlement };

export const HistoryView: React.FC<HistoryViewProps> = ({ onEditExpense }) => {
  const {
    activeProfile,
    friends,
    groups,
    expenses,
    settlements,
    removeExpense,
    removeSettlement,
  } = useApp();

  const [filters, setFilters] = useState<HistoryFilters>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'expense'; id: string; label: string }
    | { kind: 'settlement'; id: string; label: string }
    | null
  >(null);

  const allPersonIds = useMemo<PersonId[]>(
    () => ['me', ...friends.map((f) => f.id)],
    [friends]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of expenses) set.add(e.date.slice(0, 7));
    for (const s of settlements) set.add(s.date.slice(0, 7));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [expenses, settlements]);

  const filteredExpenses = useMemo(
    () => filterExpenses(expenses, filters),
    [expenses, filters]
  );

  const filteredSettlements = useMemo(
    () => filterSettlements(settlements, filters),
    [settlements, filters]
  );

  // Total expense for the current filter (settlements are NEVER counted as expenses)
  const totalExpensePaise = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amountPaise, 0),
    [filteredExpenses]
  );

  // Compute summaries from filtered expenses & settlements
  const summaries = useMemo(
    () =>
      computePersonSummaries(
        filteredExpenses,
        filteredSettlements,
        allPersonIds
      ),
    [filteredExpenses, filteredSettlements, allPersonIds]
  );

  // When a specific person is selected via card tap or dropdown, show only that person's card (or highlight it)
  const visibleSummaries = useMemo(() => {
    if (filters.personId === 'all') return summaries;
    return summaries.filter((s) => s.personId === filters.personId);
  }, [summaries, filters.personId]);

  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [
      ...filteredExpenses.map((e) => ({
        kind: 'expense' as const,
        date: e.date,
        createdAt: e.createdAt,
        data: e,
      })),
      ...filteredSettlements.map((s) => ({
        kind: 'settlement' as const,
        date: s.date,
        createdAt: s.createdAt,
        data: s,
      })),
    ];
    return items.sort((a, b) =>
      b.date !== a.date
        ? b.date.localeCompare(a.date)
        : b.createdAt.localeCompare(a.createdAt)
    );
  }, [filteredExpenses, filteredSettlements]);

  const hasActiveFilters =
    filters.personId !== 'all' ||
    filters.groupId !== 'all' ||
    filters.category !== 'all' ||
    filters.month !== 'all' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    filters.search !== '';

  const getPersonMeta = (id: PersonId) => {
    if (id === 'me') {
      return {
        name: `${activeProfile?.name ?? 'Me'} (Me)`,
        shortName: 'Me',
        avatar: activeProfile?.avatar ?? '😊',
        color: activeProfile?.color ?? '#0f766e',
      };
    }
    const f = friends.find((fr) => fr.id === id);
    return {
      name: f?.name ?? 'Unknown',
      shortName: f?.name ?? 'Unknown',
      avatar: f?.avatar ?? '👤',
      color: f?.color ?? '#64748b',
    };
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Top Total Expense Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 p-5 text-white shadow-lg shadow-teal-700/20 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
              {filters.personId === 'all'
                ? 'Total Expenses (Current Filter)'
                : `Expenses Involving ${getPersonMeta(filters.personId).shortName}`}
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">
              {formatPaise(totalExpensePaise)}
            </p>
          </div>
          <div className="rounded-xl bg-white/15 px-3 py-1.5 text-right text-xs font-medium text-teal-50 backdrop-blur-xs">
            <div>{filteredExpenses.length} expense(s)</div>
            {filteredSettlements.length > 0 && (
              <div className="text-[11px] text-teal-100/90">
                {filteredSettlements.length} settlement(s) (excluded)
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search & Filter Toggle */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) =>
              setFilters((f) => ({ ...f, search: e.target.value }))
            }
            placeholder="Search by title or note..."
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-10 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition ${
            showFilters || hasActiveFilters
              ? 'border-teal-600 bg-teal-50 text-teal-700 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-300'
              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Filter className="h-4 w-4" />
          Filters
        </button>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:text-rose-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
          >
            <X className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Expandable Filter Panel */}
      {showFilters && (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Person
            </label>
            <select
              value={filters.personId}
              onChange={(e) =>
                setFilters((f) => ({ ...f, personId: e.target.value }))
              }
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="all">All People</option>
              <option value="me">{activeProfile?.name ?? 'Me'} (Me)</option>
              {friends.map((fr) => (
                <option key={fr.id} value={fr.id}>
                  {fr.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Group
            </label>
            <select
              value={filters.groupId}
              onChange={(e) =>
                setFilters((f) => ({ ...f, groupId: e.target.value }))
              }
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="all">All Groups</option>
              <option value="none">No Group / Personal</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Category
            </label>
            <select
              value={filters.category}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  category: e.target.value as ExpenseCategory | 'all',
                }))
              }
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="all">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.emoji} {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Month
            </label>
            <select
              value={filters.month}
              onChange={(e) =>
                setFilters((f) => ({ ...f, month: e.target.value }))
              }
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="all">All Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              From Date
            </label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters((f) => ({ ...f, dateFrom: e.target.value }))
              }
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              To Date
            </label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                setFilters((f) => ({ ...f, dateTo: e.target.value }))
              }
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
      )}

      {/* Per-Person Summary Cards (Tap to filter!) */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Per-Person Breakdown (Tap card to filter)
          </h3>
          {filters.personId !== 'all' && (
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, personId: 'all' }))}
              className="text-xs font-semibold text-teal-600 hover:underline dark:text-teal-400"
            >
              Show everyone
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSummaries.map((sum) => {
            const meta = getPersonMeta(sum.personId);
            const isSelected = filters.personId === sum.personId;
            return (
              <button
                key={sum.personId}
                type="button"
                onClick={() =>
                  setFilters((f) => ({
                    ...f,
                    personId: isSelected ? 'all' : sum.personId,
                  }))
                }
                className={`rounded-2xl border p-4 text-left shadow-xs transition active:scale-[0.99] ${
                  isSelected
                    ? 'border-teal-600 bg-teal-50/80 ring-2 ring-teal-500/25 dark:border-teal-500 dark:bg-teal-950/40'
                    : 'border-slate-200/80 bg-white hover:border-teal-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <AvatarBadge
                    avatar={meta.avatar}
                    color={meta.color}
                    size="sm"
                  />
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {meta.name}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Total Paid
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatPaise(sum.totalPaidPaise)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Total Share
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatPaise(sum.totalSharePaise)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Balance
                    </div>
                    <div
                      className={`mt-0.5 text-sm font-bold tabular-nums ${
                        sum.balancePaise > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : sum.balancePaise < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {sum.balancePaise > 0
                        ? `Receives ${formatPaise(sum.balancePaise)}`
                        : sum.balancePaise < 0
                          ? `Pays ${formatPaise(Math.abs(sum.balancePaise))}`
                          : 'Settled'}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chronological Timeline */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Transactions ({timeline.length})
        </h3>

        {timeline.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <Calendar className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              No transactions match your current filter.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add an expense or clear your filters to see records here.
            </p>
          </div>
        ) : (
          timeline.map((item) => {
            if (item.kind === 'settlement') {
              const st = item.data;
              const fromName = getShortPersonName(st.fromPersonId, friends);
              const toName = getShortPersonName(st.toPersonId, friends);
              return (
                <div
                  key={`st-${st.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                      <HandCoins className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>{fromName}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{toName}</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:bg-emerald-900/70 dark:text-emerald-300">
                          Settlement
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {st.date} • {st.paymentMethod}
                        {st.note ? ` • ${st.note}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-emerald-700 dark:text-emerald-300">
                      {formatPaise(st.amountPaise)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: 'settlement',
                          id: st.id,
                          label: `${fromName} → ${toName} (${formatPaise(st.amountPaise)})`,
                        })
                      }
                      aria-label="Delete settlement"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            }

            const exp = item.data;
            const cat = getCategoryMeta(exp.category);
            const grp = exp.groupId
              ? groups.find((g) => g.id === exp.groupId)
              : null;

            return (
              <div
                key={`exp-${exp.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                      style={{ backgroundColor: `${cat.color}20` }}
                    >
                      {cat.emoji}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="font-semibold text-slate-900 dark:text-white">
                          {exp.title}
                        </h4>
                        {grp && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {grp.name}
                          </span>
                        )}
                        {exp.isPersonal && (
                          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                            Personal
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {exp.date} • {cat.label} • {exp.paymentMethod}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="mr-1 text-base font-bold text-slate-900 dark:text-white">
                      {formatPaise(exp.amountPaise)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditExpense(exp)}
                      aria-label={`Edit ${exp.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: 'expense',
                          id: exp.id,
                          label: exp.title,
                        })
                      }
                      aria-label={`Delete ${exp.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Paid by & Split breakdown */}
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800 sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      Paid by:{' '}
                    </span>
                    <span className="text-slate-800 dark:text-slate-200">
                      {exp.payers
                        .filter((p) => p.amountPaise > 0)
                        .map(
                          (p) =>
                            `${getShortPersonName(p.personId, friends)} (${formatPaise(p.amountPaise)})`
                        )
                        .join(', ')}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      Shares:{' '}
                    </span>
                    <span className="text-slate-800 dark:text-slate-200">
                      {exp.splits
                        .filter((s) => s.amountPaise > 0)
                        .map(
                          (s) =>
                            `${getShortPersonName(s.personId, friends)} (${formatPaise(s.amountPaise)})`
                        )
                        .join(', ')}
                    </span>
                  </div>
                </div>
                {exp.note && (
                  <p className="mt-1.5 text-xs italic text-slate-500 dark:text-slate-400">
                    Note: {exp.note}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={
          confirmDelete?.kind === 'settlement'
            ? 'Delete Settlement?'
            : 'Delete Expense?'
        }
        message={`Are you sure you want to delete "${confirmDelete?.label}"? You can undo right after deleting.`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          if (confirmDelete.kind === 'expense') {
            await removeExpense(confirmDelete.id);
          } else {
            await removeSettlement(confirmDelete.id);
          }
          setConfirmDelete(null);
        }}
      />
    </div>
  );
};
