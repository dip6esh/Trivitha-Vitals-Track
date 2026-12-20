import Link from 'next/link';
import { GENDERS, RELATIONSHIPS, ageFromDob, initialOf, profileFromRow } from '@trivitha/shared';
import { Icon } from '@/components/icons';
import { Tip } from '@/components/tip';
import { createClient } from '@/lib/supabase/server';
import { deleteProfile, saveProfile, setArchived } from './actions';

const added = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default async function PeoplePage({ searchParams }: PageProps<'/people'>) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]);
  const supabase = await createClient();
  const { data } = await supabase.from('health_profiles').select('*').order('created_at');
  const profiles = (data ?? []).map(profileFromRow);
  const editing = one('edit') ? profiles.find((p) => p.id === one('edit')) : undefined;
  const showForm = Boolean(one('new') || editing);
  const confirming = one('delete');
  const error = one('error');

  return (
    <div className="stack">
      <div className="row between">
        <div className="row">
          <h1>People</h1>
          <Tip text="Tap a person to open their dashboard. Archiving hides a profile but keeps its history. Deleting removes it and its readings." />
        </div>
        {!showForm && (
          <Link className="ib primary" href="/people?new=1" aria-label="Add profile" title="Add profile" prefetch>
            <Icon name="plus" />
          </Link>
        )}
      </div>

      {showForm && (
        <form action={saveProfile} className="card stack">
          <h2>{editing ? `Edit ${editing.fullName}` : 'Add a profile'}</h2>
          <input type="hidden" name="id" value={editing?.id ?? ''} />
          <div className="two">
            <label>Full name<input name="fullName" defaultValue={editing?.fullName} required /></label>
            <label>Date of birth<input name="dateOfBirth" type="date" defaultValue={editing?.dateOfBirth} required /></label>
            <label>Gender<select name="gender" defaultValue={editing?.gender ?? ''} required><option value="" disabled>Select…</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></label>
            <label>Relationship<select name="relationship" defaultValue={editing?.relationship ?? ''} required><option value="" disabled>Select…</option>{RELATIONSHIPS.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label>Height (cm, optional)<input name="heightCm" type="number" step="0.1" min="1" max="299" defaultValue={editing?.heightCm ?? ''} /></label>
          </div>
          {error && <p role="alert" className="error">{error}</p>}
          <div className="two">
            <Link className="btn" href="/people">Cancel</Link>
            <button className="primary">{editing ? 'Save profile' : 'Add profile'}</button>
          </div>
        </form>
      )}

      <div className="grid">
        {profiles.map((p) => (
          <div key={p.id} className={`card person ${p.archivedAt ? 'off' : ''}`}>
            <div className="open">
              <span className="av">{initialOf(p.fullName)}</span>
              <span>
                <b>{p.fullName}</b>
                <span className="muted">{p.relationship}, {ageFromDob(p.dateOfBirth)} years{p.archivedAt ? ', archived' : ''}</span>
                <span className="muted">Added {added(p.createdAt)}</span>
              </span>
            </div>
            <div className="row between foot">
              <span className="muted">No readings yet</span>
              <span className="row">
                <Link className="ib" href={`/people?edit=${p.id}`} aria-label="Edit profile" title="Edit profile"><Icon name="edit" /></Link>
                <form action={setArchived}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="archive" value={p.archivedAt ? '0' : '1'} />
                  <button className="ib" aria-label={p.archivedAt ? 'Restore profile' : 'Archive profile'} title={p.archivedAt ? 'Restore profile' : 'Archive profile'}><Icon name="arch" /></button>
                </form>
                {confirming === p.id ? (
                  <form action={deleteProfile}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className="danger">Confirm delete with all readings</button>
                  </form>
                ) : (
                  <Link className="ib" href={`/people?delete=${p.id}`} aria-label="Delete profile" title="Delete profile"><Icon name="del" /></Link>
                )}
              </span>
            </div>
          </div>
        ))}
      </div>
      {profiles.length === 0 && !showForm && (
        <div className="empty">
          <Icon name="people" />
          <p>No profiles yet. Add yourself first, then family members.</p>
          <Link className="btn primary" href="/people?new=1">Add profile</Link>
        </div>
      )}
    </div>
  );
}
