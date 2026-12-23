import { Suspense } from 'react';
import { Skeleton } from '@/components/shell';
import { HomeView } from '@/components/views';

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <HomeView />
    </Suspense>
  );
}
