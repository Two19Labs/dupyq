import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/env";

const PROTECTED = ["/admin", "/account"];

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Bot probes like /wp-login.php, /.env, /feed.xml would otherwise fall into the /[college]
  // route and render a full page (which streams a 200). No real page path has a dot.
  if (/\.[a-z0-9]+$/i.test(path)) return new NextResponse(null, { status: 404 });

  const isProtected = PROTECTED.some((p) => path.startsWith(p));
  const toLogin = () => {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  };

  // No Supabase auth cookie = anonymous visitor or crawler: nothing to refresh, skip the auth client.
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!hasSession || !supabaseConfigured) return isProtected && supabaseConfigured ? toLogin() : NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Refreshes an expiring session for signed-in students and staff.
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && isProtected) return toLogin();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
