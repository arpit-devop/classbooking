import { NextResponse, type NextRequest } from "next/server";
import { logout, SESSION_COOKIE } from "@/server/auth";
import { getDb } from "@/server/db";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await logout(getDb(), token);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
