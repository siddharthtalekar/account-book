import React, { useEffect, useState } from 'react';
import {
  History,
  Home,
  Plus,
  Scale,
  User,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { AuthScreen } from './components/auth/AuthScreen';
import { BalancesView } from './components/balances/BalancesView';
import { DashboardView } from './components/dashboard/DashboardView';
import { ExpenseForm } from './components/expenses/ExpenseForm';
import { HistoryView } from './components/history/HistoryView';
import { ProfileView } from './components/profile/ProfileView';
import { AvatarBadge } from './components/ui/AvatarBadge';
import { ToastContainer } from './components/ui/ToastContainer';
import { useApp } from './context/AppContext';
import { AppTab, Expense } from './types/models';

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'history', label: 'History', icon: History },
  { id: 'add', label: 'Add', icon: Plus },
  { id: 'balances', label: 'Balances', icon: Scale },
  { id: 'profile', label: 'Profile', icon: User },
];

export const App: React.FC = () => {
  const { loading, activeProfile } = useApp();
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-lg shadow-teal-600/25">
            <Wallet className="h-6 w-6 animate-pulse" />
          </div>
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
            Loading Account Book...
          </p>
        </div>
      </div>
    );
  }

  if (!activeProfile) {
    return (
      <>
        <AuthScreen />
        <ToastContainer />
      </>
    );
  }

  const handleSelectTab = (tab: AppTab) => {
    if (tab !== 'add') setEditingExpense(null);
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-68 md:shrink-0 md:flex-col md:border-r md:border-slate-200/80 md:bg-white md:p-5 dark:md:border-slate-800/80 dark:md:bg-slate-900">
        <div className="flex items-center gap-3 px-1 py-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/20">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Account Book
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Expense & Bill Split
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleSelectTab('add')}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-teal-600/20 transition hover:brightness-105 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          New Expense
        </button>

        <nav className="mt-5 flex-1 space-y-1.5">
          {NAV_ITEMS.filter((i) => i.id !== 'add').map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-teal-50 text-teal-700 shadow-xs ring-1 ring-teal-600/15 dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-500/20'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => handleSelectTab('profile')}
          className="mt-auto flex w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 text-left transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-800/60"
        >
          <AvatarBadge
            avatar={activeProfile.avatar}
            color={activeProfile.color}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {activeProfile.name}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOnline ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {isOnline ? 'Local IndexedDB' : 'Offline Mode'}
            </div>
          </div>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-lg dark:border-slate-800/80 dark:bg-slate-900/85 md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-sm shadow-teal-600/20">
              <Wallet className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight leading-tight">
                Account Book
              </span>
              <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {isOnline ? 'Saved locally' : 'Offline mode'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSelectTab('profile')}
            className="flex items-center gap-2 rounded-full p-0.5 ring-2 ring-transparent transition active:scale-95"
            aria-label="Open profile"
          >
            <AvatarBadge
              avatar={activeProfile.avatar}
              color={activeProfile.color}
              size="sm"
            />
          </button>
        </header>

        {!isOnline && (
          <div className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
            <WifiOff className="h-3.5 w-3.5" />
            You are offline. All changes are saved locally in IndexedDB.
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-28 md:px-8 md:py-7">
          {activeTab === 'home' && (
            <DashboardView
              onAddExpense={() => {
                setEditingExpense(null);
                setActiveTab('add');
              }}
              onGoToBackup={() => setActiveTab('profile')}
            />
          )}
          {activeTab === 'history' && (
            <HistoryView
              onEditExpense={(exp) => {
                setEditingExpense(exp);
                setActiveTab('add');
              }}
            />
          )}
          {activeTab === 'add' && (
            <ExpenseForm
              editingExpense={editingExpense}
              onDone={() => {
                setEditingExpense(null);
                setActiveTab('history');
              }}
            />
          )}
          {activeTab === 'balances' && <BalancesView />}
          {activeTab === 'profile' && <ProfileView />}
        </main>
      </div>

      {/* Mobile Bottom Navigation with Raised Center Add Button */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed right-0 bottom-0 left-0 z-40 flex items-center justify-around border-t border-slate-200/80 bg-white/95 px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-lg dark:border-slate-800/80 dark:bg-slate-900/95 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;

          if (item.id === 'add') {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab('add')}
                aria-label="Add Expense"
                className="-mt-5 flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-lg shadow-teal-600/35 ring-4 ring-white transition active:scale-95 dark:ring-slate-900"
              >
                <Icon className="h-6 w-6 stroke-[2.5]" />
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 text-[11px] font-semibold transition ${
                active
                  ? 'text-teal-600 dark:text-teal-400'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                  active ? 'bg-teal-50 dark:bg-teal-950/70' : ''
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <ToastContainer />
    </div>
  );
};

export default App;
