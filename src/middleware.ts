import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PREFIXES = ["/entrar", "/api/auth/", "/_next/", "/favicon", "/og.jpg"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix))) {
    return NextResponse.next();
  }
  if (pathname.startsWith("/api/")) {
    const cookie = request.cookies.get("wp_session")?.value;
    if (!cookie) {
      return NextResponse.json(
        { error: "Autenticação necessária." },
        { status: 401, headers: { "cache-control": "private, no-store" } },
      );
    }
    return NextResponse.next();
  }
  const cookie = request.cookies.get("wp_session")?.value;
  if (!cookie) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
