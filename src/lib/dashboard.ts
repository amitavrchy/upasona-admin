// Dashboard helpers (pure, unit-tested).

export type ContentCount = { entityType: string; module: string; path: string | null; workflow: boolean; total: number; byStatus: Record<string, number> };
export type DonationRow = { key: string; currency: string; count: number; amount: number; refundedCount: number; refundedAmount: number };

/** Content totals: all items, live items and items waiting for a reviewer. */
export function contentTotals(rows: ContentCount[]) {
  let total = 0;
  let published = 0;
  let inReview = 0;
  let drafts = 0;
  for (const r of rows) {
    total += r.total;
    published += r.workflow ? (r.byStatus.published ?? 0) : r.total;
    inReview += r.byStatus.review ?? 0;
    drafts += r.byStatus.draft ?? 0;
  }
  return { total, published, inReview, drafts };
}

/** Group content rows by module, keeping only types with items unless `all` is set. */
export function contentByModule(rows: ContentCount[], all = false) {
  const out = new Map<string, ContentCount[]>();
  for (const r of rows) {
    if (!all && r.total === 0) continue;
    out.set(r.module, [...(out.get(r.module) ?? []), r]);
  }
  return [...out.entries()];
}

/** Donation report rows (grouped by currency) → one line per currency. */
export function donationTotals(rows: DonationRow[]) {
  const by = new Map<string, { currency: string; count: number; amount: number; refundedCount: number; refundedAmount: number }>();
  for (const r of rows) {
    const t = by.get(r.currency) ?? { currency: r.currency, count: 0, amount: 0, refundedCount: 0, refundedAmount: 0 };
    t.count += r.count;
    t.amount += r.amount;
    t.refundedCount += r.refundedCount;
    t.refundedAmount += r.refundedAmount;
    by.set(r.currency, t);
  }
  return [...by.values()].sort((a, b) => b.count - a.count);
}
