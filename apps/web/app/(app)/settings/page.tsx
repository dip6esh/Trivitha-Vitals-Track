import { setUnit } from '../actions';
import { getContext } from '@/lib/context';

export default async function SettingsPage() {
  const { username, unit } = await getContext();
  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <h1>Settings</h1>
      <form action={setUnit} className="card stack">
        <h2>Temperature unit</h2>
        <label>Show temperature in<select name="unit" defaultValue={unit}><option value="C">Celsius (°C)</option><option value="F">Fahrenheit (°F)</option></select></label>
        <button className="primary">Save</button>
      </form>
      <div className="card"><span className="muted">Signed in as</span><br /><b>{username}</b></div>
    </div>
  );
}
