'use client';

import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError } from '@/lib/api';
import type { Localized } from '@/lib/format';
import type { AdminAction, AdminModule } from '@/lib/resources';

export type ContentType = { entityType: string; module: AdminModule; path: string | null; workflow: boolean; localizedFields: string[]; labelField?: string };
/** The organisation (tenant) the console is working in; null is the main app. */
export type WorkingIn = { code: string; name: string; appName: string; primaryColor: string | null; status: string } | null;
/** The one division this staff member works in; null = central (every division). */
export type OwnDivision = { id: string; name: Localized } | null;
type Me = { role: string; permissions: Partial<Record<AdminModule, AdminAction[]>>; tenant?: WorkingIn; division?: OwnDivision };

type Session = {
  role: string | null;
  tenant: WorkingIn;
  division: OwnDivision;
  can: (module: AdminModule, action?: AdminAction) => boolean;
  types: ContentType[];
  typeOf: (path: string) => ContentType | undefined;
  ready: boolean;
};
const SessionContext = createContext<Session | null>(null);

function SessionProvider({ children }: { children: ReactNode }) {
  const me = useQuery({ queryKey: ['rbac-me'], queryFn: () => api<Me>('/admin/rbac/me'), staleTime: 60_000 });
  const types = useQuery({ queryKey: ['content-types'], queryFn: () => api<ContentType[]>('/admin/content/types'), staleTime: 5 * 60_000 });
  const value = useMemo<Session>(
    () => ({
      role: me.data?.role ?? null,
      tenant: me.data?.tenant ?? null,
      division: me.data?.division ?? null,
      can: (module, action = 'read') => !!me.data?.permissions[module]?.includes(action),
      types: types.data ?? [],
      typeOf: (path) => types.data?.find((t) => t.path === path),
      ready: me.isSuccess,
    }),
    [me.data, me.isSuccess, types.data],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
}

type Toast = { id: number; tone: 'ok' | 'error'; text: string };
const ToastContext = createContext<(text: string, tone?: Toast['tone']) => void>(() => undefined);

function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 7000 : 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** Toast text for any thrown error. */
export const errorText = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong.');

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: (n, e) => n < 1 && !(e instanceof ApiError && e.status < 500), refetchOnWindowFocus: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

export { SessionProvider };
