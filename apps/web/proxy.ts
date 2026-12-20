import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/register'];

export async function proxy(request: NextRequest) {
  // Without project keys nothing else can work, so show setup instructions instead of an error.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return request.nextUrl.pathname === '/setup' ? NextResponse.next() : NextResponse.rewrite(new URL('/setup', request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));

  if (!signedIn && !isPublic) return NextResponse.redirect(new URL('/login', request.url));
  if (signedIn && isPublic) return NextResponse.redirect(new URL('/people', request.url));
  // Pass the verified user on to the page, so it does not have to check the token a second time.
  const headers = new Headers(request.headers);
  headers.delete('x-uid');
  if (data?.claims) headers.set('x-uid', data.claims.sub);
  const final = NextResponse.next({ request: { headers } });
  response.cookies.getAll().forEach((c) => final.cookies.set(c));
  return final;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
