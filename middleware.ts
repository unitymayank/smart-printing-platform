import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
// Refreshes the session and blocks /dashboard for signed-out visitors (server-side, not just hidden in the UI).
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    } }
  );
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && req.nextUrl.pathname.startsWith("/dashboard")) {
    const url = req.nextUrl.clone(); url.pathname = "/login"; url.search = "";
    return NextResponse.redirect(url);
  }
  if (user && req.nextUrl.pathname.startsWith("/dashboard")) {
    // Server-side trial check: an ended trial is signed out at once.
    const { data: ok } = await supabase.rpc("check_my_access");
    if (ok === false) {
      await supabase.auth.signOut();
      const url = req.nextUrl.clone(); url.pathname = "/login"; url.search = "?e=trial";
      return NextResponse.redirect(url);
    }
  }
  return res;
}
export const config = { matcher: ["/dashboard/:path*", "/login", "/signup"] };
