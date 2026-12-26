import { DBSchema, IDBPDatabase, openDB } from 'idb';
import {
  Expense,
  Friend,
  Group,
  Profile,
  Settlement,
} from '../types/models';

interface KhataFlowDB extends DBSchema {
  profiles: {
    key: string;
    value: Profile;
  };
  friends: {
    key: string;
    value: Friend;
    indexes: { 'by-profile': string };
  };
  groups: {
    key: string;
    value: Group;
    indexes: { 'by-profile': string };
  };
  expenses: {
    key: string;
    value: Expense;
    indexes: { 'by-profile': string };
  };
  settlements: {
    key: string;
    value: Settlement;
    indexes: { 'by-profile': string };
  };
}

const DB_NAME = 'khataflow-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<KhataFlowDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<KhataFlowDB>> {
  if (!dbPromise) {
    dbPromise = openDB<KhataFlowDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profiles')) {
          db.createObjectStore('profiles', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('friends')) {
          const store = db.createObjectStore('friends', { keyPath: 'id' });
          store.createIndex('by-profile', 'profileId');
        }
        if (!db.objectStoreNames.contains('groups')) {
          const store = db.createObjectStore('groups', { keyPath: 'id' });
          store.createIndex('by-profile', 'profileId');
        }
        if (!db.objectStoreNames.contains('expenses')) {
          const store = db.createObjectStore('expenses', { keyPath: 'id' });
          store.createIndex('by-profile', 'profileId');
        }
        if (!db.objectStoreNames.contains('settlements')) {
          const store = db.createObjectStore('settlements', { keyPath: 'id' });
          store.createIndex('by-profile', 'profileId');
        }
      },
    });
  }
  return dbPromise;
}

export async function listProfiles(): Promise<Profile[]> {
  const db = await getDB();
  return db.getAll('profiles');
}

export async function saveProfile(profile: Profile): Promise<void> {
  const db = await getDB();
  await db.put('profiles', profile);
}

export async function deleteProfileData(profileId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ['profiles', 'friends', 'groups', 'expenses', 'settlements'],
    'readwrite'
  );
  await tx.objectStore('profiles').delete(profileId);

  for (const storeName of [
    'friends',
    'groups',
    'expenses',
    'settlements',
  ] as const) {
    const store = tx.objectStore(storeName);
    const keys = await store.index('by-profile').getAllKeys(profileId);
    for (const k of keys) {
      await store.delete(k);
    }
  }
  await tx.done;
}

export async function listProfileData(profileId: string): Promise<{
  friends: Friend[];
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
}> {
  const db = await getDB();
  const [friends, groups, expenses, settlements] = await Promise.all([
    db.getAllFromIndex('friends', 'by-profile', profileId),
    db.getAllFromIndex('groups', 'by-profile', profileId),
    db.getAllFromIndex('expenses', 'by-profile', profileId),
    db.getAllFromIndex('settlements', 'by-profile', profileId),
  ]);

  expenses.sort((a, b) =>
    b.date !== a.date
      ? b.date.localeCompare(a.date)
      : b.createdAt.localeCompare(a.createdAt)
  );
  settlements.sort((a, b) =>
    b.date !== a.date
      ? b.date.localeCompare(a.date)
      : b.createdAt.localeCompare(a.createdAt)
  );

  return { friends, groups, expenses, settlements };
}

export async function saveFriend(friend: Friend): Promise<void> {
  const db = await getDB();
  await db.put('friends', friend);
}

export async function deleteFriend(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('friends', id);
}

export async function saveGroup(group: Group): Promise<void> {
  const db = await getDB();
  await db.put('groups', group);
}

export async function deleteGroup(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('groups', id);
}

export async function saveExpense(expense: Expense): Promise<void> {
  const db = await getDB();
  await db.put('expenses', expense);
}

export async function deleteExpense(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('expenses', id);
}

export async function saveSettlement(settlement: Settlement): Promise<void> {
  const db = await getDB();
  await db.put('settlements', settlement);
}

export async function deleteSettlement(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('settlements', id);
}

export async function replaceProfileData(
  profile: Profile,
  friends: Friend[],
  groups: Group[],
  expenses: Expense[],
  settlements: Settlement[]
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ['profiles', 'friends', 'groups', 'expenses', 'settlements'],
    'readwrite'
  );

  await tx.objectStore('profiles').put(profile);

  for (const [storeName, items] of [
    ['friends', friends],
    ['groups', groups],
    ['expenses', expenses],
    ['settlements', settlements],
  ] as const) {
    const store = tx.objectStore(storeName);
    const existingKeys = await store.index('by-profile').getAllKeys(profile.id);
    for (const k of existingKeys) {
      await store.delete(k);
    }
    for (const item of items) {
      await store.put(item as never);
    }
  }

  await tx.done;
}
