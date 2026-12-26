import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PersonId } from '../../types/models';
import { computePersonSummaries } from '../../utils/calculations';
import {
  EXPENSE_CATEGORIES,
  currentMonthISO,
  getCategoryMeta,
} from '../../utils/constants';
import { formatPaise } from '../../utils/currency';
import {
  exportExpensesToCSV,
  exportReportToPDF,
  getShortPersonName,
} from '../../utils/export';

interface DashboardViewProps {
  onAddExpense: () => void;
  onGoToBackup: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onAddExpense,
  onGoToBackup,
}) => {
  const { activeProfile, friends, groups, expenses, settlements } = useApp();
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthISO());

  const allPersonIds = useMemo<PersonId[]>(
    () => ['me', ...friends.map((f) => f.id)],
    [friends]
  );

  // Overall balances (all time) for Amount I Owe / Owed to Me
  const overallSummaries = useMemo(
    () => computePersonSummaries(expenses, settlements, allPersonIds),
    [expenses, settlements, allPersonIds]
  );

  const myOverallBalance =
    overallSummaries.find((s) => s.personId === 'me')?.balancePaise ?? 0;

  // Monthly filtered expenses
  const monthlyExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(selectedMonth)),
    [expenses, selectedMonth]
  );

  const monthlySettlements = useMemo(
    () => settlements.filter((s) => s.date.startsWith(selectedMonth)),
    [settlements, selectedMonth]
  );

  const monthlyTotalPaise = useMemo(
    () => monthlyExpenses.reduce((acc, e) => acc + e.amountPaise, 0),
    [monthlyExpenses]
  );

  const monthlySummaries = useMemo(
    () =>
      computePersonSummaries(
        monthlyExpenses,
        monthlySettlements,
        allPersonIds
      ),
    [monthlyExpenses, monthlySettlements, allPersonIds]
  );

  const myMonthlySpendingPaise =
    monthlySummaries.find((s) => s.personId === 'me')?.totalSharePaise ?? 0;

  // Category breakdown for selected month
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of monthlyExpenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amountPaise);
    }
    return EXPENSE_CATEGORIES.map((c) => ({
      ...c,
      amountPaise: map.get(c.value) ?? 0,
    }))
      .filter((c) => c.amountPaise > 0)
      .sort((a, b) => b.amountPaise - a.amountPaise);
  }, [monthlyExpenses]);

  // Last 6 months trend
  const monthlyTrend = useMemo(() => {
    const months: string[] = [];
    const [yStr, mStr] = selectedMonth.split('-');
    const baseDate = new Date(Number(yStr), Number(mStr) - 1, 1);
    for (let i = 5; i >= 0; i--) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push(ym);
    }
    return months.map((ym) => {
      const total = expenses
        .filter((e) => e.date.startsWith(ym))
        .reduce((acc, e) => acc + e.amountPaise, 0);
      return { month: ym, totalPaise: total };
    });
  }, [expenses, selectedMonth]);

  const maxTrendPaise = Math.max(1, ...monthlyTrend.map((m) => m.totalPaise));

  // Budget progress
  const budgetPaise = activeProfile?.monthlyBudgetPaise ?? 0;
  const budgetPct =
    budgetPaise > 0 ? Math.round((myMonthlySpendingPaise / budgetPaise) * 100) : 0;

  // Backup reminder check
  const needsBackupReminder = useMemo(() => {
    if (!activeProfile || expenses.length < 3) return false;
    if (!activeProfile.lastBackupAt) return true;
    const daysSince =
      (Date.now() - new Date(activeProfile.lastBackupAt).getTime()) /
      (1000 * 60 * 60 * 24);
    return daysSince >= 7;
  }, [activeProfile, expenses.length]);

  return (
    <div className="space-y-5 pb-8">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 p-5 text-white shadow-lg shadow-teal-700/20 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
              Namaste, {activeProfile?.name} {activeProfile?.avatar}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl tabular-nums">
              {formatPaise(monthlyTotalPaise)}
            </h2>
            <p className="mt-0.5 text-xs text-teal-100/90">
              Total expenses in {selectedMonth} • {monthlyExpenses.length}{' '}
              record(s)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select month"
              className="min-h-10 rounded-xl border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-sm focus:outline-none [color-scheme:dark]"
            />
            <button
              type="button"
              onClick={onAddExpense}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-teal-800 shadow-sm transition hover:bg-teal-50 active:scale-95"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Add Expense
            </button>
          </div>
        </div>
      </div>

      {/* Backup Reminder */}
      {needsBackupReminder && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 shadow-xs dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Your data lives only on this device. Back up your records as JSON
              regularly!
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToBackup}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-amber-600 px-3 font-semibold text-white hover:bg-amber-700"
          >
            <Download className="h-3.5 w-3.5" />
            Backup Now
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Monthly Total
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950 dark:text-teal-400">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatPaise(monthlyTotalPaise)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {monthlyExpenses.length} expense(s)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              My Spending
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatPaise(myMonthlySpendingPaise)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            My share in {selectedMonth}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Amount I Owe
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
            {formatPaise(myOverallBalance < 0 ? Math.abs(myOverallBalance) : 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Overall net</div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Owed To Me
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatPaise(myOverallBalance > 0 ? myOverallBalance : 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Overall net</div>
        </div>
      </div>

      {/* Monthly Budget Bar */}
      {budgetPaise > 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-900 dark:text-white">
              Monthly Budget ({selectedMonth})
            </span>
            <span
              className={`font-bold tabular-nums ${
                budgetPct >= 100
                  ? 'text-rose-600'
                  : budgetPct >= 80
                    ? 'text-amber-600'
                    : 'text-teal-600'
              }`}
            >
              {formatPaise(myMonthlySpendingPaise)} / {formatPaise(budgetPaise)}{' '}
              ({budgetPct}%)
            </span>
          </div>
          <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                budgetPct >= 100
                  ? 'bg-rose-600'
                  : budgetPct >= 80
                    ? 'bg-amber-500'
                    : 'bg-gradient-to-r from-teal-600 to-emerald-500'
              }`}
              style={{ width: `${Math.min(100, budgetPct)}%` }}
            />
          </div>
          {budgetPct >= 80 && (
            <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-400">
              {budgetPct >= 100
                ? '⚠️ You have exceeded your monthly budget!'
                : '⚠️ You are approaching your monthly budget limit.'}
            </p>
          )}
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Category Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            By Category ({selectedMonth})
          </h3>
          {categoryBreakdown.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              No expenses recorded for {selectedMonth}.
            </p>
          ) : (
            <div className="mt-3.5 space-y-3">
              {categoryBreakdown.map((c) => {
                const pct =
                  monthlyTotalPaise > 0
                    ? Math.round((c.amountPaise / monthlyTotalPaise) * 100)
                    : 0;
                const meta = getCategoryMeta(c.value);
                return (
                  <div key={c.value}>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {meta.emoji} {meta.label}
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                        {formatPaise(c.amountPaise)}{' '}
                        <span className="font-normal text-slate-400">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: meta.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* By Person Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            By Person ({selectedMonth})
          </h3>
          {monthlyExpenses.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              No expenses recorded for {selectedMonth}.
            </p>
          ) : (
            <div className="mt-3.5 space-y-3.5">
              {monthlySummaries.map((s) => {
                const maxVal = Math.max(1, monthlyTotalPaise);
                const paidPct = Math.round((s.totalPaidPaise / maxVal) * 100);
                const sharePct = Math.round((s.totalSharePaise / maxVal) * 100);
                return (
                  <div key={s.personId} className="space-y-1.5 text-xs">
                    <div className="flex justify-between font-medium">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {getShortPersonName(s.personId, friends)}
                      </span>
                      <span className="text-slate-500 tabular-nums dark:text-slate-400">
                        Paid {formatPaise(s.totalPaidPaise)} • Share{' '}
                        {formatPaise(s.totalSharePaise)}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all duration-500"
                          style={{ width: `${paidPct}%` }}
                          title="Paid"
                        />
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all duration-500"
                          style={{ width: `${sharePct}%` }}
                          title="Share"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="flex gap-4 pt-1 text-[11px] text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-teal-600" />{' '}
                  Paid
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />{' '}
                  Share
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6-Month Trend */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          6-Month Spending Trend
        </h3>
        <div className="mt-4 flex h-40 items-end justify-between gap-2.5">
          {monthlyTrend.map((m) => {
            const heightPct = Math.max(
              6,
              Math.round((m.totalPaise / maxTrendPaise) * 100)
            );
            return (
              <div
                key={m.month}
                className="flex flex-1 flex-col items-center gap-1.5"
              >
                <span className="text-[10px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                  {m.totalPaise > 0 ? formatPaise(m.totalPaise) : '₹0'}
                </span>
                <div className="flex h-26 w-full items-end justify-center">
                  <div
                    className={`w-full max-w-11 rounded-t-xl transition-all duration-500 ${
                      m.month === selectedMonth
                        ? 'bg-gradient-to-t from-teal-600 to-emerald-500 shadow-sm'
                        : 'bg-teal-500/30 hover:bg-teal-500/50 dark:bg-teal-500/25'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {m.month.slice(5)}/{m.month.slice(2, 4)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Export Monthly Report
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Download {selectedMonth} transactions for Excel or printing
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              exportExpensesToCSV(
                monthlyExpenses,
                friends,
                groups,
                `account-book-${selectedMonth}.csv`
              )
            }
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() =>
              exportReportToPDF(
                activeProfile?.name ?? 'User',
                monthlyExpenses,
                monthlySettlements,
                monthlySummaries,
                friends,
                groups,
                selectedMonth
              )
            }
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            <FileText className="h-4 w-4" />
            Export PDF
          </button>
        </div>
      </div>
    </div>
  );
};
