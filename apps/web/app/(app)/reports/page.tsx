import { Suspense } from 'react';
import { Skeleton } from '@/components/shell';
import { ReportsView } from '@/components/views';

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <ReportsView />
    </Suspense>
  );
}
