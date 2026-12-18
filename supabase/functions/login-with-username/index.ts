// Lets people sign in with a username or an email. Supabase signs in by email only,
// so usernames are resolved here, on the server, and never exposed to the browser.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const { identifier, password } = await req.json().catch(() => ({}));
  if (typeof identifier !== 'string' || typeof password !== 'string') return reply({ error: 'Invalid login details' }, 400);

  const url = Deno.env.get('SUPABASE_URL')!;
  let email = identifier.trim();
  if (!email.includes('@')) {
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: account } = await admin.from('accounts').select('id').eq('username', email.toLowerCase()).maybeSingle();
    const user = account ? (await admin.auth.admin.getUserById(account.id)).data.user : null;
    email = user?.email ?? '';
  }

  // Same answer for an unknown username and a wrong password.
  const client = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!);
  const { data, error } = await client.auth.signInWithPassword({ email: email || 'nobody@invalid.invalid', password });
  if (error || !data.session) return reply({ error: 'Invalid login details' }, 401);
  return reply({ session: data.session });
});
