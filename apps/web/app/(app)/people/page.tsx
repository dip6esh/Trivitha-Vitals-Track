import { Suspense } from 'react';
import { Skeleton } from '@/components/shell';
import { PeopleView } from '@/components/views';

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <PeopleView />
    </Suspense>
  );
}
