import type { Localized } from './format';

export type MembershipStatus = 'pending' | 'active' | 'rejected' | 'suspended' | 'cancelled';
export type PaymentStatus = 'submitted' | 'verified' | 'rejected';
export type PaymentMethod = 'bkash' | 'nagad' | 'rocket' | 'upay' | 'bank' | 'cash' | 'other';

export const MEMBER_STATUSES: MembershipStatus[] = ['pending', 'active', 'suspended', 'cancelled', 'rejected'];
export const PAYMENT_METHODS: PaymentMethod[] = ['bkash', 'nagad', 'rocket', 'upay', 'bank', 'cash', 'other'];
export const METHOD_NAMES: Record<PaymentMethod, string> = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', upay: 'Upay', bank: 'Bank', cash: 'Cash', other: 'Other' };

export type Named = { id: string; code: string; name: Localized } | null;

export const TAG_COLORS = ['slate', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink'] as const;
export type TagColor = (typeof TAG_COLORS)[number];
export type Tag = { id: string; name: string; color: TagColor };

export type Member = {
  id: string;
  userId: string;
  memberNo: string | null;
  tierId: string;
  roleId: string | null;
  /** The member's division; null = none yet. */
  regionId: string | null;
  regionName: Localized | null;
  tags: Tag[];
  status: MembershipStatus;
  monthlyFee: number;
  currency: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  note: string | null;
  adminNote: string | null;
  statusReason: string | null;
  duesStartPeriod: string | null;
  appliedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
};
export type MemberRow = Member & { email: string | null; userPhone: string | null; tierName: Localized; roleName: Localized | null; owedMonths: number; owedAmount: number };
export type Dues = { id: string; period: string; amount: number; currency: string; status: 'due' | 'paid' | 'waived'; paidAt: string | null; paymentId: string | null; waivedReason: string | null };
export type Payment = {
  id: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  transactionId: string | null;
  payerAccount: string | null;
  paidOn: string;
  periods: string[];
  status: PaymentStatus;
  note: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  receiptNo: string | null;
  recordedByAdmin?: boolean;
  createdAt: string;
};
export type PaymentRow = Payment & { membershipId: string; memberNo: string | null; fullName: string; expectedAmount: number; reviewerName: string | null; recordedBy: string | null };
export type Summary = { currentPeriod: string; owedMonths: number; owedAmount: number; pendingPayments: number; pendingAmount: number; paidThrough: string | null };
export type MemberDetail = Member & { tier: Named; role: Named; user: { email: string | null; phone: string | null; name: string | null; locale: string } | null; summary: Summary; dues: Dues[]; payments: Payment[] };
export type Options = {
  applicationsOpen: boolean;
  tiers: { id: string; code: string; name: Localized; monthlyFee: number; currency: string; openForApplication: boolean }[];
  roles: { id: string; code: string; name: Localized }[];
  dueDay: number;
  maxAdvanceMonths: number;
  currentPeriod: string;
};

/** 'YYYY-MM' moved by n months. */
export function addMonths(period: string, n: number): string {
  const [y, m] = period.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Months from a to b inclusive. */
export function periodRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let p = from; p <= to && out.length < 240; p = addMonths(p, 1)) out.push(p);
  return out;
}

/** "2026-12" → "Dec 2026". */
export function periodLabel(period: string, locale = 'en-IN'): string {
  const [y, m] = period.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** Taka typed by staff ("200", "1,250.50") → paisa; null when it is not a sensible amount. */
export function toMinor(text: string): number | null {
  const clean = text.replace(/[,\s৳]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export const toMajorText = (minor: number) => (minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2));

/** Name in English when there is one, else Bangla. */
export const nameOf = (n: Localized | null | undefined) => (n ? n.en || n.bn || '' : '');

/** A payment that does not add up to the months it covers. */
export const mismatch = (p: { amount: number; expectedAmount: number }) => p.amount !== p.expectedAmount;
