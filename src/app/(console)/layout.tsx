import { Suspense } from 'react';
import { SessionProvider } from '@/components/providers';
import { Shell } from '@/components/shell';
import { Loading } from '@/components/ui';

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <Suspense fallback={<Loading />}>
        <Shell>{children}</Shell>
      </Suspense>
    </SessionProvider>
  );
}
