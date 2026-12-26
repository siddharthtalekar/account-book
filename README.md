# KhataFlow — Daily Expense & Bill-Splitting PWA

An offline-first, mobile-first Progressive Web App (PWA) for tracking daily expenses and splitting bills in Indian Rupees (₹), built with React, TypeScript, Vite, Tailwind CSS, and IndexedDB.

---

## 1. App Plan, Screen List & Data Model

### Screen List
1. **Auth / Profile Lock (`AuthScreen`)**: Create multiple local profiles on one device, unlock with a salted SHA-256 PIN, or restore from a JSON backup. Clearly indicates it is a local device lock.
2. **Home / Dashboard (`DashboardView`)**: Monthly total, my spending, amount I owe, amount owed to me, optional monthly budget with near-limit warnings, Category/Person/6-Month charts, CSV & PDF export, and backup reminders.
3. **History (`HistoryView`)**: Total expense for the current filter at the top, tappable per-person summary cards (Total Paid, Total Share, Balance), search & multi-filter panel (person, group, category, month, date range), chronological expense & settlement timeline (settlements never counted as expenses), edit/delete with confirmation & Undo.
4. **Add / Edit Expense (`ExpenseForm`)**: Title, amount (stored in integer paise), date, category, group, payment method, note, personal expense toggle, single or multiple payers, and equal / exact / percentage / shares split with strict validation.
5. **Balances & Settle Up (`BalancesView`)**: Simplified minimum-payment settlement suggestions, full/partial settlement recording, and WhatsApp / Web Share / Copy summary.
6. **Profile, Friends, Groups & Backup (`ProfileView`)**: Edit profile & PIN, Light/Dark/System theme, Friends CRUD (with delete protection if used in records), Groups CRUD (Trip, Flat, Office, Other), and JSON Backup/Restore with validation.

### Data Model (IndexedDB `khataflow-db`)
- **Profile**: `id`, `name`, `avatar`, `color`, `pinSalt`, `pinHash`, `monthlyBudgetPaise`, `theme`, `lastBackupAt`, `createdAt`
- **Friend**: `id`, `profileId`, `name`, `avatar`, `color`, `createdAt`
- **Group**: `id`, `profileId`, `name`, `type` (`trip | flat | office | other`), `memberIds`, `createdAt`
- **Expense**: `id`, `profileId`, `title`, `amountPaise` (integer), `date`, `category`, `groupId?`, `paymentMethod`, `note?`, `isPersonal`, `payers[]`, `splitType`, `splits[]`, `createdAt`, `updatedAt`
- **Settlement**: `id`, `profileId`, `fromPersonId`, `toPersonId`, `amountPaise` (integer), `date`, `groupId?`, `paymentMethod`, `note?`, `createdAt`

---

## 2. Step-by-Step Vercel Deployment Guide (Free Hobby Plan)

1. **Push to GitHub / GitLab / Bitbucket**:
   ```bash
   git add .
   git commit -m "Initial KhataFlow PWA"
   git push origin main
   ```
2. **Import Project in Vercel**:
   - Go to [vercel.com](https://vercel.com) and sign in with your Git account (Hobby plan is free).
   - Click **Add New → Project** and select your `account-book` repository.
3. **Configure Build Settings** (auto-detected by Vite):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. **Deploy**:
   - Click **Deploy**. `vercel.json` is already included to handle SPA routing and serve `/sw.js` and `/manifest.webmanifest` with the proper headers.
5. **Install as PWA**:
   - **Android (Chrome)**: Open your Vercel URL → Tap **Install app** / **Add to Home screen**.
   - **iOS (Safari)**: Open your Vercel URL → Tap **Share** → **Add to Home Screen**.
   - **Desktop (Chrome/Edge)**: Click the **Install** icon in the address bar.
