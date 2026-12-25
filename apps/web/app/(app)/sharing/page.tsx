import { Suspense } from 'react';
import { Skeleton } from '@/components/shell';
import { SharingView } from '@/components/views';

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <SharingView />
    </Suspense>
  );
}
