import { NextResponse, type NextRequest } from "next/server";

// Endereços são sempre em minúsculas: /ADMIN, /Politica etc. redirecionam para a versão certa
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const lower = pathname.toLowerCase();
  if (pathname === lower) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = lower;
  return NextResponse.redirect(url, 308);
}

export const config = {
  // só roda quando há letra maiúscula no caminho (fora de arquivos internos e da API)
  matcher: ["/((?!_next/|api/).*[A-Z].*)"],
};
