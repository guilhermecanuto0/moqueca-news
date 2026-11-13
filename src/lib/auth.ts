import "server-only";
import { createHash, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "moqueca_admin";

// espaços ou quebra de linha colados por engano na Vercel não podem travar o login
const adminPassword = () => (process.env.ADMIN_PASSWORD ?? "").trim();

function token(): string {
  const pw = adminPassword();
  if (!pw) throw new Error("Defina ADMIN_PASSWORD no .env.local");
  return createHash("sha256").update(`moqueca:${pw}`).digest("hex");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function isAdmin(): Promise<boolean> {
  const c = (await cookies()).get(COOKIE)?.value;
  return !!c && safeEqual(c, token());
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin");
}

export async function login(password: string): Promise<boolean> {
  const pw = adminPassword();
  if (!pw || !safeEqual(password.trim(), pw)) return false;
  (await cookies()).set(COOKIE, token(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return true;
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}
