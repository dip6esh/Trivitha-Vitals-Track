import Link from 'next/link';
import { Icon } from './icons';

export function NoProfile() {
  return (
    <div className="empty">
      <Icon name="people" />
      <p>Add a profile first, then you can record readings.</p>
      <Link className="btn primary" href="/people?new=1">Add profile</Link>
    </div>
  );
}
