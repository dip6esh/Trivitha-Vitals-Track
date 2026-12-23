import { Suspense } from 'react';
import { Skeleton } from '@/components/shell';
import { SettingsView } from '@/components/views';

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <SettingsView />
    </Suspense>
  );
}
