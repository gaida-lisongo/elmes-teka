import { type NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "commerce_session";
const PARTNER_COOKIE_NAME = "elmes_partner_session";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const session = request.cookies.get(SESSION_COOKIE_NAME);
    if (session?.value) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    // Partenaire connecté : son espace, comme le patron et le vendeur retrouvent le leur.
    if (request.cookies.get(PARTNER_COOKIE_NAME)?.value) {
      return NextResponse.redirect(new URL("/partenaire", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
