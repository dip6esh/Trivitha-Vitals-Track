import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | undefined;
/** One shared browser client. It is created lazily, because it must only run in the browser. */
export const getSupabase = (): SupabaseClient =>
  (client ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!) as SupabaseClient);
export const createClient = getSupabase;
