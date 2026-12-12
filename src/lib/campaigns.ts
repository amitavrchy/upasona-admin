// Helpers for notification campaigns.

/** One row of GET /admin/notifications/campaigns/{id}/stats. */
export type StatsRow = { variant: string | null; status: string; n: number; opened: number };
export type VariantStats = { variant: string; sent: number; inbox: number; failed: number; skipped: number; opened: number };

/** Sum the per-(variant, status) rows into one line per A/B variant. */
export function variantStats(rows: StatsRow[]): VariantStats[] {
  const by = new Map<string, VariantStats>();
  for (const r of rows) {
    const key = r.variant ?? '—';
    const v = by.get(key) ?? { variant: key, sent: 0, inbox: 0, failed: 0, skipped: 0, opened: 0 };
    if (r.status === 'sent') v.sent += r.n;
    else if (r.status === 'logged') v.inbox += r.n;
    else if (r.status === 'failed') v.failed += r.n;
    else v.skipped += r.n;
    v.opened += r.opened;
    by.set(key, v);
  }
  return [...by.values()].sort((a, b) => a.variant.localeCompare(b.variant));
}

/** Opens as a share of everything delivered (push or inbox). */
export const openRate = (v: VariantStats) => {
  const delivered = v.sent + v.inbox;
  return delivered ? v.opened / delivered : 0;
};
