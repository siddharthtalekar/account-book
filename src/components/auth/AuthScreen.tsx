import React, { useRef, useState } from 'react';
import { Lock, Plus, ShieldAlert, Sparkles, Upload, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Profile } from '../../types/models';
import { validateBackupPayload } from '../../utils/backup';
import { AVATAR_OPTIONS, COLOR_PALETTE } from '../../utils/constants';
import { parseRupeesToPaise } from '../../utils/currency';
import { AvatarBadge } from '../ui/AvatarBadge';

export const AuthScreen: React.FC = () => {
  const { profiles, createProfile, loginProfile, restoreFromBackup, showToast } =
    useApp();

  const [mode, setMode] = useState<'login' | 'signup'>(
    profiles.length === 0 ? 'signup' : 'login'
  );
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(
    profiles[0] ?? null
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  // Signup state
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0]);
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [budget, setBudget] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeTarget = selectedProfile ?? profiles[0] ?? null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTarget) return;
    setError('');
    setSubmitting(true);
    try {
      const ok = await loginProfile(activeTarget.id, pin);
      if (!ok) {
        setError('Incorrect PIN. Please try again.');
      } else {
        setPin('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      setError('PIN must be 4 to 6 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const budgetPaise = budget.trim() ? parseRupeesToPaise(budget) : undefined;
      await createProfile({
        name: name.trim(),
        avatar,
        color,
        pin: newPin,
        monthlyBudgetPaise:
          budgetPaise && budgetPaise > 0 ? budgetPaise : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = validateBackupPayload(json);
      if (!res.valid) {
        setError(res.error);
        return;
      }
      await restoreFromBackup(res.payload);
    } catch {
      showToast('Could not read backup file. Ensure it is valid JSON.', {
        type: 'error',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-8 dark:bg-slate-950">
      {/* Subtle decorative gradient blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl dark:bg-teal-600/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl dark:bg-emerald-600/15"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="text-center">
          <div className="mx-auto mb-3.5 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-xl shadow-teal-600/25 ring-4 ring-white dark:ring-slate-900">
            <Wallet className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Account Book
          </h1>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            Daily expenses & bill splitting in ₹ — 100% offline
          </p>
        </div>

        {/* Device Lock Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/90 p-3.5 text-xs text-amber-900 shadow-xs dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Device Lock Only:</strong> Profiles and salted PIN hashes
            are stored locally in your browser&apos;s IndexedDB. This is a
            convenient device lock, not a secure cloud login.
          </span>
        </div>

        {/* Main Card */}
        <div className="rounded-3xl border border-slate-200/90 bg-white/95 p-6 shadow-xl shadow-slate-200/50 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-none">
          {profiles.length > 0 && (
            <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`min-h-10 rounded-xl text-sm font-semibold transition ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Unlock Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                }}
                className={`min-h-10 rounded-xl text-sm font-semibold transition ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                New Profile
              </button>
            </div>
          )}

          {mode === 'login' && activeTarget ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Select Profile
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {profiles.map((p) => {
                    const isSelected = p.id === activeTarget.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedProfile(p);
                          setPin('');
                          setError('');
                        }}
                        className={`flex min-h-14 items-center gap-3 rounded-2xl border p-3 text-left transition ${
                          isSelected
                            ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20 dark:border-teal-500 dark:bg-teal-950/40'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <AvatarBadge avatar={p.avatar} color={p.color} />
                        <div className="flex-1">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {p.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Local profile
                          </div>
                        </div>
                        <Lock
                          className={`h-4 w-4 ${
                            isSelected ? 'text-teal-600' : 'text-slate-400'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-pin"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Enter PIN for {activeTarget.name}
                </label>
                <input
                  id="login-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d*"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="min-h-12 w-full rounded-2xl border border-slate-300 bg-slate-50/50 px-4 text-center text-xl font-bold tracking-[0.4em] text-slate-900 transition focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  autoFocus
                />
              </div>

              {error && (
                <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || pin.length < 4}
                className="min-h-12 w-full rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 font-semibold text-white shadow-md shadow-teal-600/25 transition hover:brightness-105 disabled:opacity-50"
              >
                {submitting ? 'Unlocking...' : 'Unlock Account Book'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label
                  htmlFor="signup-name"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Your Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Siddharth"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Choose Avatar & Color
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_OPTIONS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAvatar(a)}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border text-lg transition ${
                        avatar === a
                          ? 'scale-105 border-teal-600 bg-teal-50 ring-2 ring-teal-500/20 dark:bg-teal-950'
                          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Color ${c}`}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        color === c
                          ? 'scale-110 border-slate-900 dark:border-white'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="signup-pin"
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    PIN (4–6 digits)
                  </label>
                  <input
                    id="signup-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) =>
                      setNewPin(e.target.value.replace(/\D/g, ''))
                    }
                    placeholder="••••"
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-center tracking-widest dark:border-slate-700 dark:bg-slate-950"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="signup-confirm"
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Confirm PIN
                  </label>
                  <input
                    id="signup-confirm"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) =>
                      setConfirmPin(e.target.value.replace(/\D/g, ''))
                    }
                    placeholder="••••"
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-center tracking-widest dark:border-slate-700 dark:bg-slate-950"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-budget"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Monthly Budget (Optional, ₹)
                </label>
                <input
                  id="signup-budget"
                  type="number"
                  min="0"
                  step="1"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="e.g., 15000"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              {error && (
                <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 font-semibold text-white shadow-md shadow-teal-600/25 transition hover:brightness-105 disabled:opacity-50"
              >
                <Plus className="h-5 w-5" />
                {submitting ? 'Creating...' : 'Create Local Profile'}
              </button>
            </form>
          )}

          {/* Restore from JSON */}
          <div className="mt-5 border-t border-slate-200 pt-4 text-center dark:border-slate-800">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
            >
              <Upload className="h-4 w-4" />
              Restore from JSON Backup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
