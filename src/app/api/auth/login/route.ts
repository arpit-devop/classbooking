import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { login, SESSION_COOKIE } from "@/server/auth";
import { getDb } from "@/server/db";
import { errorResponse } from "@/server/http";

const schema = z.object({ email: z.string().trim().min(1), password: z.string().min(1) });

export async function POST(req: NextRequest) {
  try {
    const { email, password } = schema.parse(await req.json());
    const session = await login(getDb(), email, password);
    if (!session) {
      return NextResponse.json({ error: "That email and password don't match." }, { status: 401 });
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, session.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: session.expiresAt,
    });
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
