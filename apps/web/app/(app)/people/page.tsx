import { GENDERS, RELATIONSHIPS, ageFromDob, initialOf, profileFromRow } from '@trivitha/shared';
import { createClient } from '@/lib/supabase/server';
import { deleteProfile, saveProfile, setArchived } from './actions';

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
        <h1>People</h1>
        {!showForm && <a className="primary btn" href="/people?new=1">Add profile</a>}
      </div>

      {showForm && (
        <form action={saveProfile} className="card stack">
          <h2>{editing ? `Edit ${editing.fullName}` : 'Add a profile'}</h2>
          <input type="hidden" name="id" value={editing?.id ?? ''} />
          <div className="two">
            <label>Full name<input name="fullName" defaultValue={editing?.fullName} required /></label>
            <label>Date of birth<input name="dateOfBirth" type="date" defaultValue={editing?.dateOfBirth} required /></label>
            <label>Gender<select name="gender" defaultValue={editing?.gender}>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></label>
            <label>Relationship<select name="relationship" defaultValue={editing?.relationship}>{RELATIONSHIPS.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label>Height (cm, optional)<input name="heightCm" type="number" step="0.1" min="1" max="299" defaultValue={editing?.heightCm ?? ''} /></label>
          </div>
          {error && <p role="alert" className="error">{error}</p>}
          <div className="two">
            <a className="btn" href="/people">Cancel</a>
            <button className="primary">{editing ? 'Save profile' : 'Add profile'}</button>
          </div>
        </form>
      )}

      <div className="grid">
        {profiles.map((p) => (
          <div key={p.id} className={`card ${p.archivedAt ? 'off' : ''}`}>
            <div className="row">
              <span className="av">{initialOf(p.fullName)}</span>
              <div>
                <b>{p.fullName}</b>
                <div className="muted">{p.relationship}, {ageFromDob(p.dateOfBirth)} years{p.archivedAt ? ', archived' : ''}</div>
              </div>
            </div>
            <div className="row foot">
              <a className="btn" href={`/people?edit=${p.id}`}>Edit</a>
              <form action={setArchived}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="archive" value={p.archivedAt ? '0' : '1'} />
                <button>{p.archivedAt ? 'Restore' : 'Archive'}</button>
              </form>
              {confirming === p.id ? (
                <form action={deleteProfile}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="danger">Confirm delete with all readings</button>
                </form>
              ) : (
                <a className="btn" href={`/people?delete=${p.id}`}>Delete</a>
              )}
            </div>
          </div>
        ))}
        {profiles.length === 0 && !showForm && <p className="muted">No profiles yet. Add yourself first, then family members.</p>}
      </div>
    </div>
  );
}
