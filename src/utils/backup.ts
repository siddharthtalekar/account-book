import {
  BackupPayload,
  Expense,
  Friend,
  Group,
  Profile,
  Settlement,
} from '../types/models';

export function buildBackupPayload(
  profile: Profile,
  friends: Friend[],
  groups: Group[],
  expenses: Expense[],
  settlements: Settlement[]
): BackupPayload {
  return {
    app: 'AccountBook',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    friends,
    groups,
    expenses,
    settlements,
  };
}

export function validateBackupPayload(
  raw: unknown
): { valid: true; payload: BackupPayload } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file is not a valid JSON object.' };
  }

  const obj = raw as Record<string, unknown>;
  if (
    (obj.app !== 'AccountBook' && obj.app !== 'KhataFlow') ||
    obj.version !== 1
  ) {
    return {
      valid: false,
      error: 'Unsupported backup format or version. Expected Account Book v1.',
    };
  }

  const profile = obj.profile as Record<string, unknown> | undefined;
  if (
    !profile ||
    typeof profile.id !== 'string' ||
    typeof profile.name !== 'string' ||
    typeof profile.pinHash !== 'string' ||
    typeof profile.pinSalt !== 'string'
  ) {
    return { valid: false, error: 'Backup is missing valid profile data.' };
  }

  if (
    !Array.isArray(obj.friends) ||
    !Array.isArray(obj.groups) ||
    !Array.isArray(obj.expenses) ||
    !Array.isArray(obj.settlements)
  ) {
    return {
      valid: false,
      error: 'Backup must include friends, groups, expenses, and settlements arrays.',
    };
  }

  for (const exp of obj.expenses as Record<string, unknown>[]) {
    if (
      typeof exp.id !== 'string' ||
      typeof exp.title !== 'string' ||
      typeof exp.amountPaise !== 'number' ||
      !Number.isInteger(exp.amountPaise) ||
      !Array.isArray(exp.payers) ||
      !Array.isArray(exp.splits)
    ) {
      return {
        valid: false,
        error: 'Backup contains an invalid expense record.',
      };
    }
  }

  for (const st of obj.settlements as Record<string, unknown>[]) {
    if (
      typeof st.id !== 'string' ||
      typeof st.fromPersonId !== 'string' ||
      typeof st.toPersonId !== 'string' ||
      typeof st.amountPaise !== 'number' ||
      !Number.isInteger(st.amountPaise)
    ) {
      return {
        valid: false,
        error: 'Backup contains an invalid settlement record.',
      };
    }
  }

  return { valid: true, payload: raw as BackupPayload };
}

export function isFriendUsedInRecords(
  friendId: string,
  expenses: Expense[],
  settlements: Settlement[],
  groups: Group[]
): { used: boolean; reason?: string } {
  const expenseCount = expenses.filter(
    (e) =>
      e.payers.some((p) => p.personId === friendId && p.amountPaise > 0) ||
      e.splits.some((s) => s.personId === friendId && s.amountPaise > 0)
  ).length;

  if (expenseCount > 0) {
    return {
      used: true,
      reason: `Cannot delete: used in ${expenseCount} expense${expenseCount > 1 ? 's' : ''}.`,
    };
  }

  const settlementCount = settlements.filter(
    (s) => s.fromPersonId === friendId || s.toPersonId === friendId
  ).length;

  if (settlementCount > 0) {
    return {
      used: true,
      reason: `Cannot delete: used in ${settlementCount} settlement${settlementCount > 1 ? 's' : ''}.`,
    };
  }

  const groupCount = groups.filter((g) => g.memberIds.includes(friendId)).length;
  if (groupCount > 0) {
    return {
      used: true,
      reason: `Cannot delete: member of ${groupCount} group${groupCount > 1 ? 's' : ''}. Remove from group first.`,
    };
  }

  return { used: false };
}
