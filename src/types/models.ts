export type PersonId = 'me' | string;

export type ThemeMode = 'light' | 'dark' | 'system';

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  color: string;
  pinSalt: string;
  pinHash: string;
  monthlyBudgetPaise?: number;
  theme: ThemeMode;
  lastBackupAt?: string;
  createdAt: string;
}

export interface Friend {
  id: string;
  profileId: string;
  name: string;
  avatar: string;
  color: string;
  createdAt: string;
}

export type GroupType = 'trip' | 'flat' | 'office' | 'other';

export interface Group {
  id: string;
  profileId: string;
  name: string;
  type: GroupType;
  memberIds: PersonId[];
  createdAt: string;
}

export type SplitType = 'equal' | 'exact' | 'percentage' | 'shares';

export type PaymentMethod = 'UPI' | 'Cash' | 'Card' | 'NetBanking' | 'Other';

export type ExpenseCategory =
  | 'Food'
  | 'Groceries'
  | 'Travel'
  | 'Rent'
  | 'Utilities'
  | 'Shopping'
  | 'Entertainment'
  | 'Health'
  | 'Other';

export interface PayerShare {
  personId: PersonId;
  amountPaise: number;
}

export interface SplitShare {
  personId: PersonId;
  amountPaise: number;
  rawValue?: number;
}

export interface Expense {
  id: string;
  profileId: string;
  title: string;
  amountPaise: number;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  groupId?: string;
  paymentMethod: PaymentMethod;
  note?: string;
  isPersonal: boolean;
  payers: PayerShare[];
  splitType: SplitType;
  splits: SplitShare[];
  createdAt: string;
  updatedAt: string;
}

export interface Settlement {
  id: string;
  profileId: string;
  fromPersonId: PersonId;
  toPersonId: PersonId;
  amountPaise: number;
  date: string; // YYYY-MM-DD
  groupId?: string;
  paymentMethod: PaymentMethod;
  note?: string;
  createdAt: string;
}

export interface PersonSummary {
  personId: PersonId;
  totalPaidPaise: number;
  totalSharePaise: number;
  /** Positive = will receive; Negative = has to pay */
  balancePaise: number;
}

export interface SettlementSuggestion {
  fromPersonId: PersonId;
  toPersonId: PersonId;
  amountPaise: number;
}

export interface HistoryFilters {
  personId: PersonId | 'all';
  groupId: string | 'all' | 'none';
  category: ExpenseCategory | 'all';
  month: string; // 'YYYY-MM' or 'all'
  dateFrom: string; // 'YYYY-MM-DD' or ''
  dateTo: string; // 'YYYY-MM-DD' or ''
  search: string;
}

export interface BackupPayload {
  app: 'AccountBook' | 'KhataFlow';
  version: 1;
  exportedAt: string;
  profile: Profile;
  friends: Friend[];
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
}

export type AppTab = 'home' | 'history' | 'add' | 'balances' | 'profile';
