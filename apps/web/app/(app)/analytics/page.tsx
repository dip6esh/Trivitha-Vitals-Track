import { Suspense } from 'react';
import { Skeleton } from '@/components/shell';
import { TrendsView } from '@/components/views';

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <TrendsView />
    </Suspense>
  );
}
