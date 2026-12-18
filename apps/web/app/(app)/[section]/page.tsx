import { notFound } from 'next/navigation';

const COMING: Record<string, [string, number]> = {
  add: ['Add reading', 2],
  history: ['History', 3],
  analytics: ['Analytics', 4],
  reports: ['Reports', 5],
  sharing: ['Family sharing', 6],
  reminders: ['Reminders', 7],
  settings: ['Settings', 7],
};

export default async function Coming({ params }: PageProps<'/[section]'>) {
  const { section } = await params;
  const item = COMING[section];
  if (!item) notFound();
  return (
    <div className="stack">
      <h1>{item[0]}</h1>
      <p className="muted">Planned for Phase {item[1]}.</p>
    </div>
  );
}
