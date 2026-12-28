import type { Localized } from './format';

export type Division = { id: string; code: string; name: Localized };

// ---------- committees ----------

export type CommitteeStatus = 'draft' | 'active' | 'ended';
export type Committee = { id: string; regionId: string | null; regionName: Localized | null; name: Localized; startsOn: string; endsOn: string; status: CommitteeStatus; note: string | null; previousId: string | null; members: number };
export type CommitteeSeat = { id: string; membershipId: string | null; roleId: string | null; fullName: string; roleName: Localized; memberNo: string | null; phone: string | null; memberStatus: string | null };
export type CommitteeDetail = Omit<Committee, 'members'> & { members: CommitteeSeat[] };

/** The list with the item at `i` moved by `by` places (unchanged when it would fall off an end). */
export function move<T>(list: T[], i: number, by: number): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

// ---------- attendance ----------

export const EVENT_KINDS = ['sadhay', 'onusthan', 'satsang', 'kirtan', 'festival', 'class', 'seva', 'retreat', 'other'] as const;
export const KIND_LABEL: Record<string, string> = { sadhay: 'Sadhay', onusthan: 'Onusthan', satsang: 'Satsang', kirtan: 'Kirtan', festival: 'Festival', class: 'Class', seva: 'Seva', retreat: 'Retreat', other: 'Other' };
export type Totals = { meetings: number; present: number; guests: number; rate: number };
export type AttendanceReport = {
  from: string;
  to: string;
  sessions: { eventId: string; title: Localized; kind: string; regionId: string | null; regionName: Localized | null; date: string; guests: number; present: number; expected: number }[];
  totals: Totals;
  byMonth: (Totals & { month: string })[];
  byDivision: (Totals & { regionId: string | null; name: Localized | null })[];
  top: { membershipId: string; fullName: string; memberNo: string | null; regionName: Localized | null; attended: number }[];
};

// ---------- a member's activity ----------

export type Service = { key: string; name: Localized; durationMinutes: number; fee?: number | null; currency?: string | null; online?: boolean };
export type Hours = { day: number; start: string; end: string };
export type Purohit = {
  id: string;
  services: Service[];
  city: string | null;
  serviceArea: string | null;
  phone: string | null;
  bio: Localized | null;
  weeklyHours: Hours[];
  acceptingBookings: boolean;
  active: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  bookings: Record<string, number>;
};
export type Activity = {
  lastActiveAt: string | null;
  joinedAppAt: string;
  upasona: {
    months: { month: string; completed: number; skipped: number; late: number; minutes: number; activeDays: number }[];
    streak: { current: number; longest: number };
    lastOn: string | null;
    recent: { date: string; slot: string; status: string; late: boolean; durationSeconds: number }[];
  };
  lifestyle: {
    items: { key: string; name: Localized }[];
    months: { month: string; percent: number; activeDays: number; fullDays: number; days: number }[];
    thisMonth: Record<string, number>;
    streak: { current: number; longest: number };
    recent: { date: string; done: string[] }[];
  };
  participation: { attended: number; held: number; rate: number | null; recent: { eventId: string; title: Localized; kind: string; date: string }[]; rsvps: { eventId: string; title: Localized; startsAt: string; status: string }[] };
  donations: { id: string; campaignTitle: Localized; amount: number; currency: string; method: string | null; status: string; receiptNo: string | null; paidOn: string | null; createdAt: string }[];
  contributions: { eventId: string; title: Localized; currency: string; asked: number | null; paid: number | null; status: string; paidOn: string | null }[];
  positions: { committeeId: string; committee: Localized; regionName: Localized | null; role: Localized; startsOn: string; endsOn: string; status: CommitteeStatus }[];
  purohit: Purohit | null;
};

/** Rites a member purohit is usually booked for; staff can add others. */
export const COMMON_SERVICES: { key: string; name: Localized; durationMinutes: number }[] = [
  { key: 'yajna', name: { bn: 'যজ্ঞ / হবন', en: 'Yajna / havan' }, durationMinutes: 90 },
  { key: 'namkaran', name: { bn: 'নামকরণ', en: 'Namkaran' }, durationMinutes: 90 },
  { key: 'annaprashan', name: { bn: 'অন্নপ্রাশন', en: 'Annaprashan' }, durationMinutes: 120 },
  { key: 'upanayana', name: { bn: 'উপনয়ন', en: 'Upanayana' }, durationMinutes: 180 },
  { key: 'vivaha', name: { bn: 'বিবাহ', en: 'Vivaha' }, durationMinutes: 240 },
  { key: 'griha-pravesh', name: { bn: 'গৃহপ্রবেশ', en: 'Griha pravesh' }, durationMinutes: 120 },
  { key: 'antyeshti', name: { bn: 'অন্ত্যেষ্টি', en: 'Antyeshti' }, durationMinutes: 180 },
];
/** 0 = Sunday, as the API counts. */
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---------- accounts ----------

export type FundKind = 'income' | 'expense';
export type FundOptions = { incomeCategories: string[]; expenseCategories: string[]; events: { id: string; title: Localized; currency: string; startsAt: string }[]; campaigns: { id: string; title: Localized; currency: string }[] };
export type FundEntry = {
  id: string;
  kind: FundKind;
  category: string;
  amount: number;
  currency: string;
  occurredOn: string;
  description: string;
  party: string | null;
  method: string | null;
  reference: string | null;
  regionId: string | null;
  eventId: string | null;
  campaignId: string | null;
  regionName: Localized | null;
  eventTitle: Localized | null;
  campaignTitle: Localized | null;
  createdByName: string | null;
};
export type FundSummary = {
  from: string;
  to: string;
  currency: string;
  currencies: string[];
  opening: number;
  income: number;
  expense: number;
  balance: number;
  months: { month: string; income: number; expense: number }[];
  sources: { kind: FundKind; source: string; amount: number; count: number }[];
  divisions: { regionId: string | null; name: Localized | null; income: number; expense: number; balance: number }[];
};
export type Program = {
  id: string;
  title: Localized;
  kind: string;
  status: string;
  startsAt: string;
  cancelledAt: string | null;
  regionId: string | null;
  regionName: Localized | null;
  currency: string;
  budget: number | null;
  expectedContributions: number;
  contributions: number;
  donations: number;
  otherIncome: number;
  raised: number;
  spent: number;
  balance: number;
};
export type Charity = {
  id: string;
  title: Localized;
  status: string;
  regionId: string | null;
  regionName: Localized | null;
  eventId: string | null;
  currency: string;
  goal: number | null;
  endsAt: string | null;
  raised: number;
  donations: number;
  pending: number;
  otherIncome: number;
  spent: number;
  balance: number;
};
export type ProgramDetail = Program & { entries: FundEntry[]; byCategory: { kind: FundKind; category: string; amount: number }[]; campaigns: Charity[] };

/** Cash book categories and the three sources the app counts itself, in words. */
export const FUND_LABEL: Record<string, string> = {
  dues: 'Monthly dues',
  donation: 'Donations',
  contribution: 'Programme contributions',
  opening_balance: 'Opening balance',
  collection: 'Collection',
  grant: 'Grant',
  sale: 'Sales',
  interest: 'Bank interest',
  other_income: 'Other income',
  rent: 'Rent',
  utilities: 'Electricity, water, internet',
  salary: 'Salary',
  honorarium: 'Honorarium (dakshina)',
  food: 'Food and prasad',
  decoration: 'Decoration',
  sound: 'Sound and light',
  transport: 'Transport',
  printing: 'Printing and publicity',
  relief: 'Charity and relief',
  equipment: 'Equipment',
  maintenance: 'Repairs',
  bank_charge: 'Bank charge',
  other_expense: 'Other expense',
};

/** Share of a target reached, 0–100, or null without one. */
export const percentOf = (part: number, whole: number | null) => (whole && whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : null);
