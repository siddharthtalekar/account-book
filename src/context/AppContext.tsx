import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  deleteExpense as dbDeleteExpense,
  deleteFriend as dbDeleteFriend,
  deleteGroup as dbDeleteGroup,
  deleteProfileData as dbDeleteProfileData,
  deleteSettlement as dbDeleteSettlement,
  listProfileData,
  listProfiles,
  replaceProfileData,
  saveExpense as dbSaveExpense,
  saveFriend as dbSaveFriend,
  saveGroup as dbSaveGroup,
  saveProfile as dbSaveProfile,
  saveSettlement as dbSaveSettlement,
} from '../db/database';
import {
  BackupPayload,
  Expense,
  Friend,
  Group,
  Profile,
  Settlement,
  ThemeMode,
} from '../types/models';
import { isFriendUsedInRecords } from '../utils/backup';
import { generateSaltHex, hashPin, verifyPin } from '../utils/crypto';

export interface ToastMessage {
  id: string;
  text: string;
  type?: 'info' | 'success' | 'error';
  undoAction?: () => Promise<void>;
}

interface AppContextValue {
  loading: boolean;
  profiles: Profile[];
  activeProfile: Profile | null;
  friends: Friend[];
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  showToast: (
    text: string,
    options?: {
      type?: 'info' | 'success' | 'error';
      undoAction?: () => Promise<void>;
    }
  ) => void;

  // Auth & Profiles
  createProfile: (input: {
    name: string;
    avatar: string;
    color: string;
    pin: string;
    monthlyBudgetPaise?: number;
  }) => Promise<Profile>;
  loginProfile: (profileId: string, pin: string) => Promise<boolean>;
  logoutProfile: () => void;
  updateProfile: (
    updates: Partial<
      Pick<
        Profile,
        'name' | 'avatar' | 'color' | 'monthlyBudgetPaise' | 'theme' | 'lastBackupAt'
      >
    > & { newPin?: string }
  ) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;

  // Friends & Groups
  addOrUpdateFriend: (
    friend: Omit<Friend, 'profileId' | 'createdAt'> & { createdAt?: string }
  ) => Promise<void>;
  removeFriend: (friendId: string) => Promise<{ ok: boolean; error?: string }>;
  addOrUpdateGroup: (
    group: Omit<Group, 'profileId' | 'createdAt'> & { createdAt?: string }
  ) => Promise<void>;
  removeGroup: (groupId: string) => Promise<void>;

  // Expenses & Settlements
  addOrUpdateExpense: (expense: Expense, isEdit?: boolean) => Promise<void>;
  removeExpense: (expenseId: string) => Promise<void>;
  addSettlement: (settlement: Settlement) => Promise<void>;
  removeSettlement: (settlementId: string) => Promise<void>;

  // Backup
  restoreFromBackup: (payload: BackupPayload) => Promise<void>;
  markBackupDone: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const ACTIVE_PROFILE_KEY = 'khataflow_active_profile_id';
const THEME_STORAGE_KEY = 'khataflow_theme';

function applyTheme(theme: ThemeMode) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const useDark = theme === 'dark' || (theme === 'system' && prefersDark);
  root.classList.toggle('dark', useDark);
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      text: string,
      options?: {
        type?: 'info' | 'success' | 'error';
        undoAction?: () => Promise<void>;
      }
    ) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [
        ...prev,
        { id, text, type: options?.type ?? 'info', undoAction: options?.undoAction },
      ]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, options?.undoAction ? 6000 : 3500);
    },
    []
  );

  const loadActiveData = useCallback(async (profile: Profile) => {
    const data = await listProfileData(profile.id);
    setFriends(data.friends);
    setGroups(data.groups);
    setExpenses(data.expenses);
    setSettlements(data.settlements);
    applyTheme(profile.theme);
  }, []);

  useEffect(() => {
    const savedTheme = (localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode) || 'system';
    applyTheme(savedTheme);

    (async () => {
      try {
        const all = await listProfiles();
        setProfiles(all);
        const savedId = sessionStorage.getItem(ACTIVE_PROFILE_KEY);
        if (savedId) {
          const found = all.find((p) => p.id === savedId);
          if (found) {
            setActiveProfile(found);
            await loadActiveData(found);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [loadActiveData]);

  const createProfile = useCallback(
    async (input: {
      name: string;
      avatar: string;
      color: string;
      pin: string;
      monthlyBudgetPaise?: number;
    }) => {
      const salt = generateSaltHex();
      const pinHash = await hashPin(input.pin, salt);
      const savedTheme =
        (localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode) || 'system';

      const profile: Profile = {
        id: crypto.randomUUID(),
        name: input.name.trim(),
        avatar: input.avatar,
        color: input.color,
        pinSalt: salt,
        pinHash,
        monthlyBudgetPaise: input.monthlyBudgetPaise,
        theme: savedTheme,
        createdAt: new Date().toISOString(),
      };

      await dbSaveProfile(profile);
      setProfiles((prev) => [...prev, profile]);
      setActiveProfile(profile);
      sessionStorage.setItem(ACTIVE_PROFILE_KEY, profile.id);
      await loadActiveData(profile);
      return profile;
    },
    [loadActiveData]
  );

  const loginProfile = useCallback(
    async (profileId: string, pin: string) => {
      const target = profiles.find((p) => p.id === profileId);
      if (!target) return false;
      const ok = await verifyPin(pin, target.pinSalt, target.pinHash);
      if (!ok) return false;
      setActiveProfile(target);
      sessionStorage.setItem(ACTIVE_PROFILE_KEY, target.id);
      await loadActiveData(target);
      return true;
    },
    [profiles, loadActiveData]
  );

  const logoutProfile = useCallback(() => {
    sessionStorage.removeItem(ACTIVE_PROFILE_KEY);
    setActiveProfile(null);
    setFriends([]);
    setGroups([]);
    setExpenses([]);
    setSettlements([]);
  }, []);

  const updateProfile = useCallback(
    async (
      updates: Partial<
        Pick<
          Profile,
          'name' | 'avatar' | 'color' | 'monthlyBudgetPaise' | 'theme' | 'lastBackupAt'
        >
      > & { newPin?: string }
    ) => {
      if (!activeProfile) return;
      let pinSalt = activeProfile.pinSalt;
      let pinHash = activeProfile.pinHash;
      if (updates.newPin && updates.newPin.length >= 4) {
        pinSalt = generateSaltHex();
        pinHash = await hashPin(updates.newPin, pinSalt);
      }
      const { newPin: _ignore, ...rest } = updates;
      const updated: Profile = {
        ...activeProfile,
        ...rest,
        pinSalt,
        pinHash,
      };
      await dbSaveProfile(updated);
      setActiveProfile(updated);
      setProfiles((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      if (updates.theme) {
        localStorage.setItem(THEME_STORAGE_KEY, updates.theme);
        applyTheme(updates.theme);
      }
    },
    [activeProfile]
  );

  const deleteProfile = useCallback(
    async (profileId: string) => {
      await dbDeleteProfileData(profileId);
      setProfiles((prev) => prev.filter((p) => p.id !== profileId));
      if (activeProfile?.id === profileId) {
        logoutProfile();
      }
    },
    [activeProfile, logoutProfile]
  );

  const addOrUpdateFriend = useCallback(
    async (
      input: Omit<Friend, 'profileId' | 'createdAt'> & { createdAt?: string }
    ) => {
      if (!activeProfile) return;
      const friend: Friend = {
        ...input,
        name: input.name.trim(),
        profileId: activeProfile.id,
        createdAt: input.createdAt ?? new Date().toISOString(),
      };
      await dbSaveFriend(friend);
      setFriends((prev) => {
        const exists = prev.some((f) => f.id === friend.id);
        return exists
          ? prev.map((f) => (f.id === friend.id ? friend : f))
          : [...prev, friend];
      });
    },
    [activeProfile]
  );

  const removeFriend = useCallback(
    async (friendId: string) => {
      const check = isFriendUsedInRecords(
        friendId,
        expenses,
        settlements,
        groups
      );
      if (check.used) {
        return { ok: false, error: check.reason };
      }
      await dbDeleteFriend(friendId);
      setFriends((prev) => prev.filter((f) => f.id !== friendId));
      return { ok: true };
    },
    [expenses, settlements, groups]
  );

  const addOrUpdateGroup = useCallback(
    async (
      input: Omit<Group, 'profileId' | 'createdAt'> & { createdAt?: string }
    ) => {
      if (!activeProfile) return;
      const group: Group = {
        ...input,
        name: input.name.trim(),
        profileId: activeProfile.id,
        createdAt: input.createdAt ?? new Date().toISOString(),
      };
      await dbSaveGroup(group);
      setGroups((prev) => {
        const exists = prev.some((g) => g.id === group.id);
        return exists
          ? prev.map((g) => (g.id === group.id ? group : g))
          : [...prev, group];
      });
    },
    [activeProfile]
  );

  const removeGroup = useCallback(async (groupId: string) => {
    await dbDeleteGroup(groupId);
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
  }, []);

  const addOrUpdateExpense = useCallback(
    async (expense: Expense, isEdit = false) => {
      const previous = isEdit
        ? expenses.find((e) => e.id === expense.id)
        : undefined;

      await dbSaveExpense(expense);
      setExpenses((prev) => {
        const exists = prev.some((e) => e.id === expense.id);
        const next = exists
          ? prev.map((e) => (e.id === expense.id ? expense : e))
          : [expense, ...prev];
        return next.sort((a, b) =>
          b.date !== a.date
            ? b.date.localeCompare(a.date)
            : b.createdAt.localeCompare(a.createdAt)
        );
      });

      if (isEdit && previous) {
        showToast(`Updated "${expense.title}"`, {
          type: 'success',
          undoAction: async () => {
            await dbSaveExpense(previous);
            setExpenses((prev) =>
              prev.map((e) => (e.id === previous.id ? previous : e))
            );
          },
        });
      } else {
        showToast(`Added "${expense.title}"`, {
          type: 'success',
          undoAction: async () => {
            await dbDeleteExpense(expense.id);
            setExpenses((prev) => prev.filter((e) => e.id !== expense.id));
          },
        });
      }
    },
    [expenses, showToast]
  );

  const removeExpense = useCallback(
    async (expenseId: string) => {
      const deleted = expenses.find((e) => e.id === expenseId);
      if (!deleted) return;
      await dbDeleteExpense(expenseId);
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));

      showToast(`Deleted "${deleted.title}"`, {
        type: 'info',
        undoAction: async () => {
          await dbSaveExpense(deleted);
          setExpenses((prev) =>
            [deleted, ...prev].sort((a, b) =>
              b.date !== a.date
                ? b.date.localeCompare(a.date)
                : b.createdAt.localeCompare(a.createdAt)
            )
          );
        },
      });
    },
    [expenses, showToast]
  );

  const addSettlement = useCallback(
    async (settlement: Settlement) => {
      await dbSaveSettlement(settlement);
      setSettlements((prev) =>
        [settlement, ...prev].sort((a, b) =>
          b.date !== a.date
            ? b.date.localeCompare(a.date)
            : b.createdAt.localeCompare(a.createdAt)
        )
      );
      showToast('Settlement recorded', {
        type: 'success',
        undoAction: async () => {
          await dbDeleteSettlement(settlement.id);
          setSettlements((prev) => prev.filter((s) => s.id !== settlement.id));
        },
      });
    },
    [showToast]
  );

  const removeSettlement = useCallback(
    async (settlementId: string) => {
      const deleted = settlements.find((s) => s.id === settlementId);
      if (!deleted) return;
      await dbDeleteSettlement(settlementId);
      setSettlements((prev) => prev.filter((s) => s.id !== settlementId));
      showToast('Settlement removed', {
        type: 'info',
        undoAction: async () => {
          await dbSaveSettlement(deleted);
          setSettlements((prev) =>
            [deleted, ...prev].sort((a, b) =>
              b.date !== a.date
                ? b.date.localeCompare(a.date)
                : b.createdAt.localeCompare(a.createdAt)
            )
          );
        },
      });
    },
    [settlements, showToast]
  );

  const restoreFromBackup = useCallback(
    async (payload: BackupPayload) => {
      await replaceProfileData(
        payload.profile,
        payload.friends,
        payload.groups,
        payload.expenses,
        payload.settlements
      );
      const all = await listProfiles();
      setProfiles(all);
      setActiveProfile(payload.profile);
      sessionStorage.setItem(ACTIVE_PROFILE_KEY, payload.profile.id);
      await loadActiveData(payload.profile);
      showToast('Backup restored successfully!', { type: 'success' });
    },
    [loadActiveData, showToast]
  );

  const markBackupDone = useCallback(async () => {
    await updateProfile({ lastBackupAt: new Date().toISOString() });
  }, [updateProfile]);

  const value = useMemo<AppContextValue>(
    () => ({
      loading,
      profiles,
      activeProfile,
      friends,
      groups,
      expenses,
      settlements,
      toasts,
      dismissToast,
      showToast,
      createProfile,
      loginProfile,
      logoutProfile,
      updateProfile,
      deleteProfile,
      addOrUpdateFriend,
      removeFriend,
      addOrUpdateGroup,
      removeGroup,
      addOrUpdateExpense,
      removeExpense,
      addSettlement,
      removeSettlement,
      restoreFromBackup,
      markBackupDone,
    }),
    [
      loading,
      profiles,
      activeProfile,
      friends,
      groups,
      expenses,
      settlements,
      toasts,
      dismissToast,
      showToast,
      createProfile,
      loginProfile,
      logoutProfile,
      updateProfile,
      deleteProfile,
      addOrUpdateFriend,
      removeFriend,
      addOrUpdateGroup,
      removeGroup,
      addOrUpdateExpense,
      removeExpense,
      addSettlement,
      removeSettlement,
      restoreFromBackup,
      markBackupDone,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
