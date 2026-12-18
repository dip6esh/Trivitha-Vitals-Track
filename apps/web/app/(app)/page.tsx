import { redirect } from 'next/navigation';

// The dashboard arrives in Phase 3. Until then, People is the landing screen.
export default function Home() {
  redirect('/people');
}
