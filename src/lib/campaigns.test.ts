import { describe, expect, it } from 'vitest';
import { openRate, variantStats } from './campaigns';

describe('campaign stats', () => {
  it('folds status rows into one line per variant', () => {
    const rows = [
      { variant: 'b', status: 'sent', n: 4, opened: 1 },
      { variant: 'a', status: 'sent', n: 10, opened: 3 },
      { variant: 'a', status: 'failed', n: 2, opened: 0 },
      { variant: 'a', status: 'logged', n: 5, opened: 2 },
      { variant: 'b', status: 'skipped', n: 1, opened: 0 },
    ];
    const out = variantStats(rows);
    expect(out).toEqual([
      { variant: 'a', sent: 10, inbox: 5, failed: 2, skipped: 0, opened: 5 },
      { variant: 'b', sent: 4, inbox: 0, failed: 0, skipped: 1, opened: 1 },
    ]);
    expect(openRate(out[0]!)).toBeCloseTo(5 / 15);
    expect(openRate({ variant: 'x', sent: 0, inbox: 0, failed: 1, skipped: 0, opened: 0 })).toBe(0);
  });
});
