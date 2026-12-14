// Organisations (tenants): each runs its own copy of the app with its own name, colours,
// features and data, in a separate database schema.

import type { Localized } from './format';

export const TENANT_FEATURES = [
  'upasona', 'pranayam', 'ashtanga', 'scripture', 'daily', 'library', 'panjika', 'audio', 'sanskrit', 'quiz',
  'chatbot', 'names', 'kids', 'temples', 'pandits', 'events', 'donations', 'membership', 'forum', 'videos', 'messaging',
] as const;
export type TenantFeature = (typeof TENANT_FEATURES)[number];

export const FEATURE_NAMES: Record<TenantFeature, string> = {
  upasona: 'Upasona schedule and reminders',
  pranayam: 'Pranayam',
  ashtanga: 'Ashtanga yoga',
  scripture: 'Scripture',
  daily: 'Daily mantra and motivation',
  library: 'Library',
  panjika: 'Panjika and festivals',
  audio: 'Bhajans and audio',
  sanskrit: 'Sanskrit learning',
  quiz: 'Quiz',
  chatbot: 'Assistant (chatbot)',
  names: 'Baby names',
  kids: 'Kids corner',
  temples: 'Temples',
  pandits: 'Pandits',
  events: 'Events',
  donations: 'Donations',
  membership: 'Membership and dues',
  forum: 'Forum',
  videos: 'Videos',
  messaging: 'SMS and WhatsApp messaging',
};

/** Features with content that can be copied from the main app. */
export const COPYABLE: TenantFeature[] = ['upasona', 'pranayam', 'ashtanga', 'scripture', 'daily', 'library', 'panjika', 'audio', 'sanskrit', 'quiz', 'chatbot', 'names', 'kids', 'temples', 'pandits', 'forum', 'videos'];

export const STAFF_ROLES = ['super_admin', 'editor', 'moderator', 'content_reviewer'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export const ROLE_NAMES: Record<StaffRole | 'user', string> = {
  super_admin: 'Admin',
  editor: 'Editor',
  moderator: 'Moderator',
  content_reviewer: 'Content reviewer',
  user: 'No staff role',
};

export type Branding = {
  appName: string;
  title?: Localized;
  tagline?: Localized;
  about?: Localized;
  logoUrl?: string;
  iconUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  defaultLanguage?: 'bn' | 'en' | 'hi';
  contact?: { phone?: string; whatsapp?: string; email?: string; address?: string; website?: string; facebook?: string; mapUrl?: string };
};
export type Messaging = { sms: boolean; whatsapp: boolean; moderators: boolean; countryCode: string; signature?: string };
export type Tenant = {
  id: string;
  code: string;
  schemaName: string;
  name: string;
  status: 'provisioning' | 'active' | 'suspended';
  branding: Branding;
  features: Partial<Record<TenantFeature, boolean>>;
  roles: Partial<Record<StaffRole, boolean>>;
  messaging: Messaging;
  build: { androidPackage?: string; iosBundleId?: string };
  discoverable: boolean;
  note: string | null;
  lastMigration: string | null;
  createdAt: string;
  stats: { users: number; staff: number; members: number; active7d: number } | null;
  upToDate?: boolean;
  latestMigration?: string | null;
};
export type Staff = { id: string; name: string | null; email: string | null; phone: string | null; role: StaffRole; lastActiveAt: string | null; disabled: boolean };

/** A code from a name: "Shanti Sangha, Dhaka" → "shanti-sangha-dhaka". */
export function codeFrom(name: string) {
  const c = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/, '');
  return /^[a-z]/.test(c) ? c : c ? `org-${c}`.slice(0, 30) : '';
}

export const validCode = (c: string) => /^[a-z][a-z0-9-]{2,29}$/.test(c);

/** An Android package from a code: "shanti-sangha" → "org.upasona.shanti_sangha". */
export const packageFrom = (code: string, prefix = 'org.upasona') => (code ? `${prefix}.${code.replaceAll('-', '_')}` : '');

/** Drop empty strings (and objects left empty) so optional fields aren't sent blank. */
export function compact<T>(value: T): T | undefined {
  if (typeof value === 'string') return (value.trim() ? value.trim() : undefined) as T | undefined;
  if (Array.isArray(value) || value === null || typeof value !== 'object') return value;
  const out = Object.fromEntries(Object.entries(value).flatMap(([k, v]) => {
    const c = compact(v);
    return c === undefined ? [] : [[k, c]];
  }));
  return (Object.keys(out).length ? out : undefined) as T | undefined;
}
