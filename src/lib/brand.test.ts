import { describe, expect, it } from 'vitest';
import { orgName, orgTagline, PRODUCT } from './brand';
import { DICTS } from './i18n';

describe('brand', () => {
  it('names the organisation in the interface language', () => {
    expect(orgName('en')).toEqual({ text: 'Bangladesh Agniveer', lang: 'en' });
    expect(orgName('bn')).toEqual({ text: 'বাংলাদেশ অগ্নিবীর', lang: 'bn' });
  });

  it('shows the Bangla tagline where the organisation has no translation of its own', () => {
    expect(orgTagline('en')).toEqual({ text: 'Fearless Knights of Truth', lang: 'en' });
    expect(orgTagline('hi')).toEqual(orgTagline('bn'));
  });

  it('keeps the product name untranslated', () => {
    for (const dict of [DICTS.bn, DICTS.hi]) {
      for (const [key, value] of Object.entries(dict)) if (key.includes(PRODUCT)) expect(value, key).toContain(PRODUCT);
    }
  });
});
