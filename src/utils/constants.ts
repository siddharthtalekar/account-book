import { ExpenseCategory, GroupType, PaymentMethod } from '../types/models';

export const EXPENSE_CATEGORIES: {
  value: ExpenseCategory;
  label: string;
  emoji: string;
  color: string;
}[] = [
  { value: 'Food', label: 'Food & Dining', emoji: '🍽️', color: '#f97316' },
  { value: 'Groceries', label: 'Groceries', emoji: '🛒', color: '#22c55e' },
  { value: 'Travel', label: 'Travel & Commute', emoji: '🚕', color: '#3b82f6' },
  { value: 'Rent', label: 'Rent & Housing', emoji: '🏠', color: '#8b5cf6' },
  { value: 'Utilities', label: 'Bills & Utilities', emoji: '⚡', color: '#eab308' },
  { value: 'Shopping', label: 'Shopping', emoji: '🛍️', color: '#ec4899' },
  { value: 'Entertainment', label: 'Entertainment', emoji: '🎬', color: '#06b6d4' },
  { value: 'Health', label: 'Health & Medical', emoji: '💊', color: '#ef4444' },
  { value: 'Other', label: 'Other', emoji: '📌', color: '#64748b' },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Cash',
  'Card',
  'NetBanking',
  'Other',
];

export const GROUP_TYPES: { value: GroupType; label: string; emoji: string }[] = [
  { value: 'trip', label: 'Trip', emoji: '✈️' },
  { value: 'flat', label: 'Flat / Roommates', emoji: '🏢' },
  { value: 'office', label: 'Office / Team', emoji: '💼' },
  { value: 'other', label: 'Other', emoji: '👥' },
];

export const AVATAR_OPTIONS = [
  '😊', '😎', '🧑🏽‍💻', '👩🏽‍🎨', '🧔🏽', '🧑🏽‍🍳', '🦊', '🐼', '🦁', '🌟', '🚀', '☕'
];

export const COLOR_PALETTE = [
  '#0f766e', // teal
  '#0284c7', // sky
  '#2563eb', // blue
  '#7c3aed', // violet
  '#db2777', // pink
  '#dc2626', // red
  '#ea580c', // orange
  '#16a34a', // green
  '#ca8a04', // amber
  '#475569', // slate
];

export function getCategoryMeta(category: ExpenseCategory) {
  return (
    EXPENSE_CATEGORIES.find((c) => c.value === category) ??
    EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]
  );
}

export function getGroupTypeMeta(type: GroupType) {
  return GROUP_TYPES.find((g) => g.value === type) ?? GROUP_TYPES[GROUP_TYPES.length - 1];
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}
