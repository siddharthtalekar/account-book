import React, { useRef, useState } from 'react';
import {
  Download,
  Edit2,
  LogOut,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Friend, Group, GroupType, PersonId, ThemeMode } from '../../types/models';
import { buildBackupPayload, validateBackupPayload } from '../../utils/backup';
import {
  AVATAR_OPTIONS,
  COLOR_PALETTE,
  GROUP_TYPES,
  getGroupTypeMeta,
} from '../../utils/constants';
import { paiseToRupeeInput, parseRupeesToPaise } from '../../utils/currency';
import { AvatarBadge } from '../ui/AvatarBadge';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export const ProfileView: React.FC = () => {
  const {
    activeProfile,
    friends,
    groups,
    expenses,
    settlements,
    updateProfile,
    logoutProfile,
    addOrUpdateFriend,
    removeFriend,
    addOrUpdateGroup,
    removeGroup,
    restoreFromBackup,
    markBackupDone,
    showToast,
  } = useApp();

  // Profile edit state
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [pName, setPName] = useState(activeProfile?.name ?? '');
  const [pAvatar, setPAvatar] = useState(activeProfile?.avatar ?? AVATAR_OPTIONS[0]);
  const [pColor, setPColor] = useState(activeProfile?.color ?? COLOR_PALETTE[0]);
  const [pBudget, setPBudget] = useState(
    activeProfile?.monthlyBudgetPaise
      ? paiseToRupeeInput(activeProfile.monthlyBudgetPaise)
      : ''
  );
  const [pNewPin, setPNewPin] = useState('');

  // Friend modal state
  const [friendModal, setFriendModal] = useState<{
    id?: string;
    name: string;
    avatar: string;
    color: string;
    createdAt?: string;
  } | null>(null);

  // Group modal state
  const [groupModal, setGroupModal] = useState<{
    id?: string;
    name: string;
    type: GroupType;
    memberIds: PersonId[];
    createdAt?: string;
  } | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'friend'; id: string; name: string }
    | { kind: 'group'; id: string; name: string }
    | null
  >(null);

  const restoreInputRef = useRef<HTMLInputElement>(null);

  if (!activeProfile) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    if (pNewPin && !/^\d{4,6}$/.test(pNewPin)) {
      showToast('New PIN must be 4–6 digits.', { type: 'error' });
      return;
    }
    const budgetPaise = pBudget.trim() ? parseRupeesToPaise(pBudget) : undefined;
    await updateProfile({
      name: pName.trim(),
      avatar: pAvatar,
      color: pColor,
      monthlyBudgetPaise:
        budgetPaise && budgetPaise > 0 ? budgetPaise : undefined,
      newPin: pNewPin || undefined,
    });
    setPNewPin('');
    setEditProfileOpen(false);
    showToast('Profile updated!', { type: 'success' });
  };

  const handleSaveFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendModal || !friendModal.name.trim()) return;
    await addOrUpdateFriend({
      id: friendModal.id ?? crypto.randomUUID(),
      name: friendModal.name.trim(),
      avatar: friendModal.avatar,
      color: friendModal.color,
      createdAt: friendModal.createdAt,
    });
    setFriendModal(null);
    showToast(friendModal.id ? 'Friend updated!' : 'Friend added!', {
      type: 'success',
    });
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupModal || !groupModal.name.trim()) return;
    await addOrUpdateGroup({
      id: groupModal.id ?? crypto.randomUUID(),
      name: groupModal.name.trim(),
      type: groupModal.type,
      memberIds: groupModal.memberIds,
      createdAt: groupModal.createdAt,
    });
    setGroupModal(null);
    showToast(groupModal.id ? 'Group updated!' : 'Group created!', {
      type: 'success',
    });
  };

  const handleExportJSON = async () => {
    const payload = buildBackupPayload(
      activeProfile,
      friends,
      groups,
      expenses,
      settlements
    );
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `account-book-backup-${activeProfile.name.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    await markBackupDone();
    showToast('JSON backup downloaded!', { type: 'success' });
  };

  const handleRestoreJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = validateBackupPayload(parsed);
      if (!res.valid) {
        showToast(res.error, { type: 'error' });
        return;
      }
      await restoreFromBackup(res.payload);
    } catch {
      showToast('Invalid JSON backup file.', { type: 'error' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Active Profile Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <AvatarBadge
              avatar={activeProfile.avatar}
              color={activeProfile.color}
              size="lg"
            />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {activeProfile.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Local profile • Device lock enabled
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPName(activeProfile.name);
                setPAvatar(activeProfile.avatar);
                setPColor(activeProfile.color);
                setPBudget(
                  activeProfile.monthlyBudgetPaise
                    ? paiseToRupeeInput(activeProfile.monthlyBudgetPaise)
                    : ''
                );
                setEditProfileOpen((v) => !v);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit Profile
            </button>
            <button
              type="button"
              onClick={logoutProfile}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock / Switch
            </button>
          </div>
        </div>

        {/* Theme Switcher */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Appearance
          </span>
          <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['light', 'dark', 'system'] as ThemeMode[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => updateProfile({ theme: t })}
                className={`inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold capitalize transition ${
                  activeProfile.theme === t
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t === 'light' && <Sun className="h-3.5 w-3.5" />}
                {t === 'dark' && <Moon className="h-3.5 w-3.5" />}
                {t}
              </button>
            ))}
          </div>
        </div>

        {editProfileOpen && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Name
                </label>
                <input
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Monthly Budget (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={pBudget}
                  onChange={(e) => setPBudget(e.target.value)}
                  placeholder="Optional"
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Change PIN (Leave blank to keep current)
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pNewPin}
                onChange={(e) => setPNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="4–6 digits"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {AVATAR_OPTIONS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setPAvatar(a)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                    pAvatar === a
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {COLOR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPColor(c)}
                  className={`h-6 w-6 rounded-full border-2 ${
                    pColor === c
                      ? 'border-slate-900 dark:border-white'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditProfileOpen(false)}
                className="min-h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-10 rounded-xl bg-teal-600 px-4 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Save Profile
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Friends Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Friends ({friends.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              People you split bills with
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setFriendModal({
                name: '',
                avatar: AVATAR_OPTIONS[2],
                color: COLOR_PALETTE[1],
              })
            }
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <UserPlus className="h-4 w-4" />
            Add Friend
          </button>
        </div>

        {friends.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800">
            No friends added yet. Add Amit, Ravi, or your flatmates to start
            splitting!
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {friends.map((f: Friend) => (
              <div
                key={f.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className="flex items-center gap-2.5">
                  <AvatarBadge avatar={f.avatar} color={f.color} size="sm" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {f.name}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setFriendModal({
                        id: f.id,
                        name: f.name,
                        avatar: f.avatar,
                        color: f.color,
                        createdAt: f.createdAt,
                      })
                    }
                    aria-label={`Edit ${f.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({ kind: 'friend', id: f.id, name: f.name })
                    }
                    aria-label={`Delete ${f.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Groups Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Groups ({groups.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Trips, flats, office teams
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setGroupModal({
                name: '',
                type: 'trip',
                memberIds: ['me', ...friends.map((f) => f.id)],
              })
            }
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-700"
          >
            <Plus className="h-4 w-4" />
            New Group
          </button>
        </div>

        {groups.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800">
            No groups yet. Create a Trip, Flat, or Office group.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {groups.map((g: Group) => {
              const meta = getGroupTypeMeta(g.type);
              return (
                <div
                  key={g.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">{meta.emoji}</span>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {g.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {meta.label} • {g.memberIds.length} member(s)
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setGroupModal({
                          id: g.id,
                          name: g.name,
                          type: g.type,
                          memberIds: g.memberIds,
                          createdAt: g.createdAt,
                        })
                      }
                      aria-label={`Edit ${g.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({ kind: 'group', id: g.id, name: g.name })
                      }
                      aria-label={`Delete ${g.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Data Safety: Backup & Restore */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
          <div className="flex-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Data Safety & Backup
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              All data is stored locally in IndexedDB. Export a JSON backup
              regularly so you never lose records if you clear browser data.
            </p>
            {activeProfile.lastBackupAt && (
              <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Last backup:{' '}
                {new Date(activeProfile.lastBackupAt).toLocaleString('en-IN')}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportJSON}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-600 px-4 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Download className="h-4 w-4" />
                Download JSON Backup
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreJSON}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Upload className="h-4 w-4" />
                Restore JSON Backup
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Friend Modal */}
      {friendModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveFriend}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {friendModal.id ? 'Edit Friend' : 'Add Friend'}
            </h3>
            <input
              type="text"
              value={friendModal.name}
              onChange={(e) =>
                setFriendModal((m) => (m ? { ...m, name: e.target.value } : m))
              }
              placeholder="Friend's name (e.g., Amit)"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              autoFocus
              required
            />
            <div className="flex flex-wrap gap-1.5">
              {AVATAR_OPTIONS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() =>
                    setFriendModal((m) => (m ? { ...m, avatar: a } : m))
                  }
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                    friendModal.avatar === a
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {COLOR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() =>
                    setFriendModal((m) => (m ? { ...m, color: c } : m))
                  }
                  className={`h-6 w-6 rounded-full border-2 ${
                    friendModal.color === c
                      ? 'border-slate-900 dark:border-white'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFriendModal(null)}
                className="min-h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-10 rounded-xl bg-teal-600 px-4 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Group Modal */}
      {groupModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveGroup}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-teal-600" />
              {groupModal.id ? 'Edit Group' : 'Create Group'}
            </h3>
            <input
              type="text"
              value={groupModal.name}
              onChange={(e) =>
                setGroupModal((m) => (m ? { ...m, name: e.target.value } : m))
              }
              placeholder="e.g., Goa Trip 2026"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              autoFocus
              required
            />
            <div className="grid grid-cols-2 gap-2">
              {GROUP_TYPES.map((gt) => (
                <button
                  key={gt.value}
                  type="button"
                  onClick={() =>
                    setGroupModal((m) => (m ? { ...m, type: gt.value } : m))
                  }
                  className={`min-h-10 rounded-xl border px-3 text-left text-xs font-semibold ${
                    groupModal.type === gt.value
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {gt.emoji} {gt.label}
                </button>
              ))}
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">
                Select Members
              </span>
              <div className="max-h-40 space-y-1.5 overflow-y-auto">
                <label className="flex items-center gap-2 rounded-lg p-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={groupModal.memberIds.includes('me')}
                    onChange={() =>
                      setGroupModal((m) => {
                        if (!m) return m;
                        const has = m.memberIds.includes('me');
                        return {
                          ...m,
                          memberIds: has
                            ? m.memberIds.filter((id) => id !== 'me')
                            : ['me', ...m.memberIds],
                        };
                      })
                    }
                    className="h-4 w-4 accent-teal-600"
                  />
                  <span>{activeProfile.name} (Me)</span>
                </label>
                {friends.map((f) => (
                  <label
                    key={f.id}
                    className="flex items-center gap-2 rounded-lg p-1.5 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={groupModal.memberIds.includes(f.id)}
                      onChange={() =>
                        setGroupModal((m) => {
                          if (!m) return m;
                          const has = m.memberIds.includes(f.id);
                          return {
                            ...m,
                            memberIds: has
                              ? m.memberIds.filter((id) => id !== f.id)
                              : [...m.memberIds, f.id],
                          };
                        })
                      }
                      className="h-4 w-4 accent-teal-600"
                    />
                    <span>
                      {f.avatar} {f.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGroupModal(null)}
                className="min-h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-10 rounded-xl bg-teal-600 px-4 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Save Group
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete ${confirmDelete?.kind === 'friend' ? 'Friend' : 'Group'}?`}
        message={`Are you sure you want to delete "${confirmDelete?.name}"?`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          if (confirmDelete.kind === 'friend') {
            const res = await removeFriend(confirmDelete.id);
            if (!res.ok) {
              showToast(res.error ?? 'Cannot delete friend.', {
                type: 'error',
              });
            } else {
              showToast('Friend deleted.', { type: 'info' });
            }
          } else {
            await removeGroup(confirmDelete.id);
            showToast('Group deleted.', { type: 'info' });
          }
          setConfirmDelete(null);
        }}
      />
    </div>
  );
};
