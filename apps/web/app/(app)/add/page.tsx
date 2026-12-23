import { Suspense } from 'react';
import { Skeleton } from '@/components/shell';
import { AddView } from '@/components/views';

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <AddView />
    </Suspense>
  );
}
