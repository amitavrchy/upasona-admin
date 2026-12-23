import { describe, expect, it } from 'vitest';
import { cleanSite, cleanText, cleanUrl, type SiteValues } from './site-settings';

describe('songothon page values', () => {
  it('leaves out empty translations', () => {
    expect(cleanText({ bn: ' ক ', en: ' ', hi: 'क' })).toEqual({ bn: 'ক', hi: 'क' });
  });

  it('makes links https and never keeps another scheme', () => {
    expect(cleanUrl(' agniveerbangla.org ')).toBe('https://agniveerbangla.org');
    expect(cleanUrl('http://a.org/x')).toBe('https://a.org/x');
    expect(cleanUrl('https://a.org')).toBe('https://a.org');
    expect(cleanUrl('javascript:alert(1)')).toBe('https://javascript:alert(1)');
    expect(cleanUrl('  ')).toBe('');
  });

  it('cleans every field and fills missing links', () => {
    const v = {
      'branding.poweredBy': { enabled: false, text: { bn: ' x ' }, url: '' },
      'sangathan.profile': { name: { bn: 'ক' }, tagline: { bn: '' }, mission: { bn: '' }, missionUrl: '', links: { facebook: 'facebook.com/a' }, contact: { phone: ' 1 ', email: '', address: '' } },
      'sangathan.showCommittee': true,
    } as unknown as SiteValues;
    const out = cleanSite(v);
    expect(out['branding.poweredBy']).toEqual({ enabled: false, text: { bn: 'x' }, url: '' });
    expect(out['sangathan.profile'].links).toEqual({ website: '', facebook: 'https://facebook.com/a', youtube: '', instagram: '', telegram: '', twitter: '' });
    expect(out['sangathan.profile'].contact.phone).toBe('1');
  });
});
