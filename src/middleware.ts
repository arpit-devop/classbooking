import { NextResponse, type NextRequest } from "next/server";

/**
 * Bounce signed-out visitors to /login, except on the public pages: the class
 * schedule and a member's private booking link (/b/<token>). This only checks the cookie exists,
 * for a fast redirect at the edge; the real check (valid, unexpired session,
 * role) happens on the server in every page and API route.
 */
export function middleware(req: NextRequest) {
  if (!req.cookies.has("sb_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|login|schedule$|b/|_next|favicon.ico|.*\\.(?:png|svg|ico|css|js)$).*)"],
};
