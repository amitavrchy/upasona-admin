// The "Powered by" line and the organisation profile, edited together on the Songothon page.

export type Text = { bn: string; en?: string; hi?: string };
export type PoweredBy = { enabled: boolean; text: Text; url: string };
export const LINKS = ['website', 'facebook', 'youtube', 'instagram', 'telegram', 'twitter'] as const;
export type LinkKey = (typeof LINKS)[number];
export type Profile = {
  name: Text;
  tagline: Text;
  mission: Text;
  missionUrl: string;
  links: Record<LinkKey, string>;
  contact: { phone: string; email: string; address: string };
};
export type SiteValues = { 'branding.poweredBy': PoweredBy; 'sangathan.profile': Profile; 'sangathan.showCommittee': boolean };
export const SITE_KEYS = ['branding.poweredBy', 'sangathan.profile', 'sangathan.showCommittee'] as const;

/** Trimmed; an empty English or Hindi is left out so the apps fall back to Bangla. */
export const cleanText = (t: Text): Text => ({ bn: t.bn.trim(), ...(t.en?.trim() ? { en: t.en.trim() } : {}), ...(t.hi?.trim() ? { hi: t.hi.trim() } : {}) });

/** "example.org" and "http://…" typed by hand become https links; empty stays empty. */
export function cleanUrl(v: string): string {
  const s = v.trim();
  if (!s) return '';
  return `https://${s.replace(/^https?:\/\//i, '')}`;
}

export function cleanSite(v: SiteValues): SiteValues {
  const p = v['sangathan.profile'];
  const by = v['branding.poweredBy'];
  return {
    'branding.poweredBy': { enabled: by.enabled, text: cleanText(by.text), url: cleanUrl(by.url) },
    'sangathan.profile': {
      name: cleanText(p.name),
      tagline: cleanText(p.tagline),
      mission: cleanText(p.mission),
      missionUrl: cleanUrl(p.missionUrl),
      links: Object.fromEntries(LINKS.map((k) => [k, cleanUrl(p.links[k] ?? '')])) as Profile['links'],
      contact: { phone: p.contact.phone.trim(), email: p.contact.email.trim(), address: p.contact.address.trim() },
    },
    'sangathan.showCommittee': v['sangathan.showCommittee'],
  };
}
