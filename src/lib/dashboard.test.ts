import { describe, expect, it } from 'vitest';
import { contentByModule, contentTotals, donationTotals, type ContentCount } from './dashboard';

const rows: ContentCount[] = [
  { entityType: 'video', module: 'videos', path: 'videos', workflow: true, total: 3, byStatus: { draft: 1, review: 1, published: 1 } },
  { entityType: 'region', module: 'regions', path: 'regions', workflow: false, total: 2, byStatus: {} },
  { entityType: 'temple', module: 'temples', path: 'temples', workflow: true, total: 0, byStatus: {} },
];

describe('dashboard helpers', () => {
  it('totals content, counting non-workflow items as live', () => {
    expect(contentTotals(rows)).toEqual({ total: 5, published: 3, inReview: 1, drafts: 1 });
  });

  it('groups by module and hides empty types', () => {
    expect(contentByModule(rows).map(([m]) => m)).toEqual(['videos', 'regions']);
    expect(contentByModule(rows, true)).toHaveLength(3);
  });

  it('sums donations per currency', () => {
    const out = donationTotals([
      { key: 'BDT', currency: 'BDT', count: 2, amount: 100_000, refundedCount: 0, refundedAmount: 0 },
      { key: 'USD', currency: 'USD', count: 1, amount: 2500, refundedCount: 1, refundedAmount: 900 },
    ]);
    expect(out[0]).toEqual({ currency: 'BDT', count: 2, amount: 100_000, refundedCount: 0, refundedAmount: 0 });
    expect(out[1]?.refundedAmount).toBe(900);
  });
});
