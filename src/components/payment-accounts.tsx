'use client';

import { useT } from './locale';
import { METHOD_NAMES, type PaymentMethod } from '@/lib/membership';

/** One place people send money to (a bKash number, a bank account...), shown on the pay screens. */
export type Account = { method: PaymentMethod; label: string; account: string; accountType?: string; instructions?: { bn: string; en?: string; hi?: string } };

const blank = (method: PaymentMethod): Account => ({ method, label: '', account: '', accountType: 'Personal', instructions: { bn: '' } });

/** Rows worth saving, trimmed (cash needs no account number). */
export const cleanAccounts = (accounts: Account[]) =>
  accounts
    .filter((a) => a.label.trim() && (a.account.trim() || a.method === 'cash'))
    .map((a) => ({
      ...a,
      label: a.label.trim(),
      account: a.account.trim(),
      accountType: a.accountType?.trim() || undefined,
      instructions: a.instructions?.bn.trim() ? { ...a.instructions, bn: a.instructions.bn.trim() } : undefined,
    }));

export function PaymentAccountsEditor({ accounts, onChange, write, methods }: { accounts: Account[]; onChange: (a: Account[]) => void; write: boolean; methods: PaymentMethod[] }) {
  const t = useT();
  const setAccount = (i: number, patch: Partial<Account>) => onChange(accounts.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  return (
    <>
      {accounts.map((a, i) => (
        <fieldset key={i} className="fieldset" style={{ display: 'grid', gap: 8 }}>
          <div className="grid-form">
            <div className="field">
              <label htmlFor={`pa-m-${i}`}>{t('Method')}</label>
              <select id={`pa-m-${i}`} className="select" value={a.method} disabled={!write} onChange={(e) => setAccount(i, { method: e.target.value as PaymentMethod })}>
                {methods.map((m) => (
                  <option key={m} value={m}>
                    {METHOD_NAMES[m]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`pa-l-${i}`}>{t('Label')}</label>
              <input id={`pa-l-${i}`} className="input" placeholder="bKash (Temple fund)" value={a.label} disabled={!write} onChange={(e) => setAccount(i, { label: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`pa-a-${i}`}>{t('Number or account')}</label>
              <input id={`pa-a-${i}`} className="input" placeholder="01XXXXXXXXX" value={a.account} disabled={!write} onChange={(e) => setAccount(i, { account: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`pa-t-${i}`}>{t('Account type')}</label>
              <input id={`pa-t-${i}`} className="input" placeholder={t('Personal, Merchant, Agent…')} value={a.accountType ?? ''} disabled={!write} onChange={(e) => setAccount(i, { accountType: e.target.value })} />
            </div>
            <div className="field span-all">
              <label htmlFor={`pa-i-${i}`}>{t('Instructions (Bangla)')}</label>
              <input id={`pa-i-${i}`} className="input" placeholder="Send Money করুন, রেফারেন্সে সদস্য নম্বর লিখুন" value={a.instructions?.bn ?? ''} disabled={!write} onChange={(e) => setAccount(i, { instructions: { ...a.instructions, bn: e.target.value } })} />
            </div>
            <div className="field span-all">
              <label htmlFor={`pa-ie-${i}`}>{t('Instructions (English)')}</label>
              <input id={`pa-ie-${i}`} className="input" value={a.instructions?.en ?? ''} disabled={!write} onChange={(e) => setAccount(i, { instructions: { bn: a.instructions?.bn ?? '', ...a.instructions, en: e.target.value } })} />
            </div>
          </div>
          {write ? (
            <div className="actions">
              <button type="button" className="btn btn-sm btn-danger" onClick={() => onChange(accounts.filter((_, j) => j !== i))}>
                {t('Remove')}
              </button>
            </div>
          ) : null}
        </fieldset>
      ))}
      {write && accounts.length < 10 ? (
        <button type="button" className="btn" style={{ justifySelf: 'start' }} onClick={() => onChange([...accounts, blank(methods[0])])}>
          {t('Add a payment account')}
        </button>
      ) : null}
    </>
  );
}
