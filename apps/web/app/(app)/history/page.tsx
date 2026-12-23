import { Suspense } from 'react';
import { Skeleton } from '@/components/shell';
import { HistoryView } from '@/components/views';

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <HistoryView />
    </Suspense>
  );
}
