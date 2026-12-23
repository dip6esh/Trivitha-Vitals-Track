import { AppShell } from '@/components/shell';

// The shell and every screen are static. Data comes from this device first, then refreshes from your account.
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return <AppShell>{children}</AppShell>;
}
