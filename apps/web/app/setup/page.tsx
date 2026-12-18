export const metadata = { title: 'Set up Trivitha' };

export default function Setup() {
  return (
    <main className="auth">
      <div className="card stack" style={{ width: 'min(100%, 560px)' }}>
        <h1>Connect Trivitha to Supabase</h1>
        <p>The web app can't find your project keys yet.</p>
        <ol style={{ paddingLeft: 20, display: 'grid', gap: 8 }}>
          <li>In the Supabase dashboard, open your project, then <b>Project Settings → API Keys</b>.</li>
          <li>Copy <b>apps/web/.env.example</b> to <b>apps/web/.env.local</b>.</li>
          <li>Paste in the <b>Project URL</b> and the <b>publishable key</b>.</li>
          <li>Stop the server and run <code>npm run web</code> again.</li>
        </ol>
        <p className="muted">Don't use the secret or service role key here. It must never go in a web or mobile app.</p>
      </div>
    </main>
  );
}
