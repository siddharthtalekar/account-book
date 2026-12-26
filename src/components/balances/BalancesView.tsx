import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  HandCoins,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PaymentMethod,
  PersonId,
  SettlementSuggestion,
} from '../../types/models';
import { computePersonSummaries, simplifyDebts } from '../../utils/calculations';
import { PAYMENT_METHODS, todayISO } from '../../utils/constants';
import {
  formatPaise,
  paiseToRupeeInput,
  parseRupeesToPaise,
} from '../../utils/currency';
import {
  buildSettlementShareText,
  getShortPersonName,
} from '../../utils/export';
import { AvatarBadge } from '../ui/AvatarBadge';

export const BalancesView: React.FC = () => {
  const {
    activeProfile,
    friends,
    groups,
    expenses,
    settlements,
    addSettlement,
    showToast,
  } = useApp();

  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [settleModal, setSettleModal] = useState<{
    fromPersonId: PersonId;
    toPersonId: PersonId;
    amountInput: string;
    paymentMethod: PaymentMethod;
    date: string;
    note: string;
  } | null>(null);

  const allPersonIds = useMemo<PersonId[]>(
    () => ['me', ...friends.map((f) => f.id)],
    [friends]
  );

  const scopedExpenses = useMemo(() => {
    if (groupFilter === 'all') return expenses;
    return expenses.filter((e) => e.groupId === groupFilter);
  }, [expenses, groupFilter]);

  const scopedSettlements = useMemo(() => {
    if (groupFilter === 'all') return settlements;
    return settlements.filter((s) => s.groupId === groupFilter);
  }, [settlements, groupFilter]);

  const summaries = useMemo(
    () =>
      computePersonSummaries(scopedExpenses, scopedSettlements, allPersonIds),
    [scopedExpenses, scopedSettlements, allPersonIds]
  );

  const suggestions = useMemo(() => simplifyDebts(summaries), [summaries]);

  const openSettleModal = (s?: SettlementSuggestion) => {
    const defaultFrom = s?.fromPersonId ?? friends[0]?.id ?? 'me';
    const defaultTo = s?.toPersonId ?? 'me';
    setSettleModal({
      fromPersonId: defaultFrom,
      toPersonId: defaultTo,
      amountInput: s ? paiseToRupeeInput(s.amountPaise) : '',
      paymentMethod: 'UPI',
      date: todayISO(),
      note: '',
    });
  };

  const handleSaveSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile || !settleModal) return;
    const amountPaise = parseRupeesToPaise(settleModal.amountInput);
    if (
      amountPaise <= 0 ||
      settleModal.fromPersonId === settleModal.toPersonId
    ) {
      showToast('Enter a valid amount and two different people.', {
        type: 'error',
      });
      return;
    }

    await addSettlement({
      id: crypto.randomUUID(),
      profileId: activeProfile.id,
      fromPersonId: settleModal.fromPersonId,
      toPersonId: settleModal.toPersonId,
      amountPaise,
      date: settleModal.date,
      groupId: groupFilter !== 'all' ? groupFilter : undefined,
      paymentMethod: settleModal.paymentMethod,
      note: settleModal.note.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
    setSettleModal(null);
  };

  const shareText = useMemo(() => {
    if (!activeProfile) return '';
    return buildSettlementShareText(
      activeProfile.name,
      suggestions,
      summaries,
      friends
    );
  }, [activeProfile, suggestions, summaries, friends]);

  const handleWhatsAppShare = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Account Book Balance Summary',
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to copy
      }
    }
    await navigator.clipboard.writeText(shareText);
    showToast('Summary copied to clipboard!', { type: 'success' });
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareText);
    showToast('Summary copied to clipboard!', { type: 'success' });
  };

  const getPersonMeta = (id: PersonId) => {
    if (id === 'me') {
      return {
        name: 'Me',
        avatar: activeProfile?.avatar ?? '😊',
        color: activeProfile?.color ?? '#0f766e',
      };
    }
    const f = friends.find((fr) => fr.id === id);
    return {
      name: f?.name ?? 'Unknown',
      avatar: f?.avatar ?? '👤',
      color: f?.color ?? '#64748b',
    };
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Balances & Settle Up
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Simplified to the fewest payments possible
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Filter balances by group"
            className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <option value="all">All Balances</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          {friends.length > 0 && (
            <button
              type="button"
              onClick={() => openSettleModal()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <HandCoins className="h-4 w-4" />
              Record Payment
            </button>
          )}
        </div>
      </div>

      {/* Share Summary Actions */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <span className="mr-auto text-xs font-semibold text-slate-600 dark:text-slate-400">
          Share balance summary:
        </span>
        <button
          type="button"
          onClick={handleWhatsAppShare}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-4 w-4" />
          WhatsApp
        </button>
        <button
          type="button"
          onClick={handleNativeShare}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Share2 className="h-4 w-4" />
          Share
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Copy className="h-4 w-4" />
          Copy
        </button>
      </div>

      {/* Suggested Settlements */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Suggested Payments ({suggestions.length})
        </h3>

        {suggestions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/40 p-8 text-center dark:border-emerald-900 dark:bg-emerald-950/20">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
              All settled up!
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Nobody owes anything right now.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {suggestions.map((s, idx) => {
              const from = getPersonMeta(s.fromPersonId);
              const to = getPersonMeta(s.toPersonId);
              return (
                <div
                  key={`${s.fromPersonId}-${s.toPersonId}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-2.5">
                    <AvatarBadge
                      avatar={from.avatar}
                      color={from.color}
                      size="sm"
                    />
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {from.name}
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                    <AvatarBadge avatar={to.avatar} color={to.color} size="sm" />
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {to.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-base font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                      {formatPaise(s.amountPaise)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openSettleModal(s)}
                      className="min-h-10 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-105"
                    >
                      Settle Up
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Individual Net Balances */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Net Position by Person
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {summaries.map((sum) => {
            const meta = getPersonMeta(sum.personId);
            return (
              <div
                key={sum.personId}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2.5">
                  <AvatarBadge
                    avatar={meta.avatar}
                    color={meta.color}
                    size="sm"
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {meta.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Paid {formatPaise(sum.totalPaidPaise)} • Share{' '}
                      {formatPaise(sum.totalSharePaise)}
                    </div>
                  </div>
                </div>
                <div
                  className={`text-sm font-bold ${
                    sum.balancePaise > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : sum.balancePaise < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500'
                  }`}
                >
                  {sum.balancePaise > 0
                    ? `+${formatPaise(sum.balancePaise)}`
                    : sum.balancePaise < 0
                      ? formatPaise(sum.balancePaise)
                      : 'Settled'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Settle Up Modal (Full or Partial) */}
      {settleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveSettlement}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Record Settlement
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Supports full or partial payments. Appears in history without
              inflating expenses.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  From (Payer)
                </label>
                <select
                  value={settleModal.fromPersonId}
                  onChange={(e) =>
                    setSettleModal((m) =>
                      m ? { ...m, fromPersonId: e.target.value } : m
                    )
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {allPersonIds.map((id) => (
                    <option key={id} value={id}>
                      {getShortPersonName(id, friends)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  To (Receiver)
                </label>
                <select
                  value={settleModal.toPersonId}
                  onChange={(e) =>
                    setSettleModal((m) =>
                      m ? { ...m, toPersonId: e.target.value } : m
                    )
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {allPersonIds.map((id) => (
                    <option key={id} value={id}>
                      {getShortPersonName(id, friends)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={settleModal.amountInput}
                  onChange={(e) =>
                    setSettleModal((m) =>
                      m ? { ...m, amountInput: e.target.value } : m
                    )
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Date
                </label>
                <input
                  type="date"
                  value={settleModal.date}
                  onChange={(e) =>
                    setSettleModal((m) =>
                      m ? { ...m, date: e.target.value } : m
                    )
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Method
                </label>
                <select
                  value={settleModal.paymentMethod}
                  onChange={(e) =>
                    setSettleModal((m) =>
                      m
                        ? {
                            ...m,
                            paymentMethod: e.target.value as PaymentMethod,
                          }
                        : m
                    )
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={settleModal.note}
                  onChange={(e) =>
                    setSettleModal((m) =>
                      m ? { ...m, note: e.target.value } : m
                    )
                  }
                  placeholder="GPay / Cash"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSettleModal(null)}
                className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-11 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Save Settlement
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
