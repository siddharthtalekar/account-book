import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Expense,
  Friend,
  Group,
  PersonId,
  PersonSummary,
  Settlement,
  SettlementSuggestion,
} from '../types/models';
import { formatPaise } from './currency';

export function getPersonName(
  personId: PersonId,
  meName: string,
  friends: Friend[]
): string {
  if (personId === 'me') return `${meName} (Me)`;
  return friends.find((f) => f.id === personId)?.name ?? 'Unknown';
}

export function getShortPersonName(
  personId: PersonId,
  friends: Friend[]
): string {
  if (personId === 'me') return 'Me';
  return friends.find((f) => f.id === personId)?.name ?? 'Unknown';
}

function csvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportExpensesToCSV(
  expenses: Expense[],
  friends: Friend[],
  groups: Group[],
  filename = 'account-book-expenses.csv'
): void {
  const headers = [
    'Date',
    'Title',
    'Category',
    'Group',
    'Payment Method',
    'Amount (INR)',
    'Paid By',
    'Split Between',
    'Note',
  ];

  const rows = expenses.map((e) => {
    const groupName = e.groupId
      ? groups.find((g) => g.id === e.groupId)?.name ?? ''
      : 'Personal / Direct';
    const paidBy = e.payers
      .filter((p) => p.amountPaise > 0)
      .map(
        (p) =>
          `${getShortPersonName(p.personId, friends)}: ${formatPaise(p.amountPaise)}`
      )
      .join('; ');
    const splitBetween = e.splits
      .filter((s) => s.amountPaise > 0)
      .map(
        (s) =>
          `${getShortPersonName(s.personId, friends)}: ${formatPaise(s.amountPaise)}`
      )
      .join('; ');

    return [
      e.date,
      e.title,
      e.category,
      groupName,
      e.paymentMethod,
      (e.amountPaise / 100).toFixed(2),
      paidBy,
      splitBetween,
      e.note ?? '',
    ]
      .map(csvCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function pdfAmount(paise: number): string {
  const abs = Math.abs(Math.round(paise)) / 100;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: paise % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${paise < 0 ? '-' : ''}Rs. ${formatted}`;
}

export function exportReportToPDF(
  profileName: string,
  expenses: Expense[],
  settlements: Settlement[],
  summaries: PersonSummary[],
  friends: Friend[],
  groups: Group[],
  periodLabel: string
): void {
  const doc = new jsPDF();
  const totalPaise = expenses.reduce((acc, e) => acc + e.amountPaise, 0);

  doc.setFontSize(18);
  doc.setTextColor(15, 118, 110);
  doc.text('Account Book Expense Report', 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Profile: ${profileName}  |  Period: ${periodLabel}  |  Total Expenses: ${pdfAmount(totalPaise)}`,
    14,
    25
  );

  // Person Summary Table
  autoTable(doc, {
    startY: 31,
    head: [['Person', 'Total Paid', 'Total Share', 'Net Balance']],
    body: summaries.map((s) => [
      getShortPersonName(s.personId, friends),
      pdfAmount(s.totalPaidPaise),
      pdfAmount(s.totalSharePaise),
      s.balancePaise > 0
        ? `Receives ${pdfAmount(s.balancePaise)}`
        : s.balancePaise < 0
          ? `Pays ${pdfAmount(Math.abs(s.balancePaise))}`
          : 'Settled',
    ]),
    headStyles: { fillColor: [15, 118, 110] },
    styles: { fontSize: 9 },
  });

  const afterSummaryY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 70;

  // Expenses Table
  autoTable(doc, {
    startY: afterSummaryY + 8,
    head: [['Date', 'Title', 'Category', 'Group', 'Amount', 'Paid By']],
    body: expenses.map((e) => [
      e.date,
      e.title,
      e.category,
      e.groupId ? groups.find((g) => g.id === e.groupId)?.name ?? '-' : '-',
      pdfAmount(e.amountPaise),
      e.payers
        .filter((p) => p.amountPaise > 0)
        .map(
          (p) =>
            `${getShortPersonName(p.personId, friends)} (${pdfAmount(p.amountPaise)})`
        )
        .join(', '),
    ]),
    headStyles: { fillColor: [30, 41, 59] },
    styles: { fontSize: 8 },
  });

  if (settlements.length > 0) {
    const afterExpY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY ?? 140;
    autoTable(doc, {
      startY: afterExpY + 8,
      head: [['Date', 'From', 'To', 'Amount', 'Method']],
      body: settlements.map((s) => [
        s.date,
        getShortPersonName(s.fromPersonId, friends),
        getShortPersonName(s.toPersonId, friends),
        pdfAmount(s.amountPaise),
        s.paymentMethod,
      ]),
      headStyles: { fillColor: [5, 150, 105] },
      styles: { fontSize: 8 },
    });
  }

  doc.save(`account-book-report-${periodLabel.replace(/\s+/g, '-').toLowerCase()}.pdf`);
}

export function buildSettlementShareText(
  profileName: string,
  suggestions: SettlementSuggestion[],
  summaries: PersonSummary[],
  friends: Friend[]
): string {
  const lines: string[] = [
    `*Account Book Balance Summary (${profileName})*`,
    '',
  ];

  if (suggestions.length === 0) {
    lines.push('All balances are settled! 🎉');
  } else {
    lines.push('*Suggested Settlements:*');
    for (const s of suggestions) {
      const from = getShortPersonName(s.fromPersonId, friends);
      const to = getShortPersonName(s.toPersonId, friends);
      lines.push(`• ${from} pays ${to}: ${formatPaise(s.amountPaise)}`);
    }
  }

  lines.push('', '*Breakdown:*');
  for (const sum of summaries) {
    const name = getShortPersonName(sum.personId, friends);
    const status =
      sum.balancePaise > 0
        ? `receives ${formatPaise(sum.balancePaise)}`
        : sum.balancePaise < 0
          ? `pays ${formatPaise(Math.abs(sum.balancePaise))}`
          : 'settled';
    lines.push(
      `• ${name}: Paid ${formatPaise(sum.totalPaidPaise)}, Share ${formatPaise(sum.totalSharePaise)} (${status})`
    );
  }

  return lines.join('\n');
}
