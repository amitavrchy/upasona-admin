// Messaging through the staff member's own phone: links that open the SMS app or WhatsApp with
// the number and text filled in. Nothing is sent by the server.

export type Channel = 'sms' | 'whatsapp';
export type Audience = 'all' | 'members' | 'owing' | 'pending' | 'tier' | 'staff';
export const AUDIENCES: Audience[] = ['members', 'owing', 'pending', 'tier', 'staff', 'all'];

export type Vars = { name: string; memberNo: string; owed: string; months: number | string; org: string };
export type Recipient = {
  userId: string;
  name: string | null;
  phone: string;
  whatsapp: string | null;
  role: string;
  memberNo: string | null;
  memberStatus: string | null;
  tierName: Record<string, string> | null;
  owedMonths: number;
  owedAmount: number;
  currency: string | null;
  lastMessagedAt: string | null;
  vars: Vars;
};
export type MessagingSettings = { sms: boolean; whatsapp: boolean; moderators: boolean; countryCode: string; signature: string; org: string };
export type Template = { id: string; name: string; body: string; channel: 'any' | Channel };

/** Fill {placeholders}; unknown ones stay visible so a typo shows. */
export function render(body: string, vars: Partial<Record<string, string | number | null>>) {
  return body.replace(/\{(\w+)\}/g, (m, key: string) => {
    const v = vars[key];
    return v === undefined || v === null || v === '' ? m : String(v);
  });
}

/** The message for one person, with the organisation's signature when it has one. */
export const messageFor = (body: string, vars: Vars, signature: string) => {
  const text = render(body, vars).trim();
  return signature && !text.endsWith(signature) ? `${text}\n${signature}` : text;
};

/** Placeholders left unfilled (empty values or typos). */
export const unfilled = (text: string) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];

/** Opens the phone's SMS app; several numbers make a group message where the phone supports it. */
export function smsHref(phones: string[], text: string, ios = false) {
  const to = phones.map((p) => p.replace(/[^\d+]/g, '')).join(',');
  // iOS reads "&body=" after the number(s), Android "?body=".
  return `sms:${to}${ios ? '&' : '?'}body=${encodeURIComponent(text)}`;
}

/** Opens WhatsApp (app or web) on a chat with the number and the text typed in. */
export const whatsappHref = (number: string, text: string) => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
