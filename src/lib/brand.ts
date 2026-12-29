import type { UiLocale } from './i18n';

/** The product's name, the same in every interface language. */
export const PRODUCT = 'Daily Vedic Life';

type OrgText = { text: string; lang: UiLocale };

const ORG_NAME: Record<UiLocale, string> = { bn: 'বাংলাদেশ অগ্নিবীর', en: 'Bangladesh Agniveer', hi: 'बांग्लादेश अग्निवीर' };

/**
 * Bangladesh Agniveer's own wording: the Bangla is on its logo and website (agniveerbangla.org),
 * the English on its YouTube channel. It publishes no Hindi version, so Hindi shows the Bangla.
 */
const ORG_TAGLINE: Partial<Record<UiLocale, string>> & { bn: string } = { bn: 'সত্য প্রকাশে নির্ভীক সৈনিক', en: 'Fearless Knights of Truth' };

export const orgName = (locale: UiLocale): OrgText => ({ text: ORG_NAME[locale], lang: locale });

export const orgTagline = (locale: UiLocale): OrgText => {
  const text = ORG_TAGLINE[locale];
  return text ? { text, lang: locale } : { text: ORG_TAGLINE.bn, lang: 'bn' };
};
