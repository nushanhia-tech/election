import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  getAdminSession,
  signPayload,
  verifyPasswordHash,
} from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<boolean> {
  const expectedUser = process.env.ADMIN_USERNAME || "admin";
  if (username !== expectedUser) return false;

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("admin_settings")
        .select("value")
        .eq("key", "admin_password")
        .maybeSingle();

      if (data?.value) {
        return verifyPasswordHash(password, data.value);
      }
    } catch {
      // Fall back to environment password if table doesn't exist yet
    }
  }

  const expectedPass = process.env.ADMIN_PASSWORD || "election2026";
  return password === expectedPass;
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    username: session.username,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    const valid = await verifyAdminCredentials(username, password);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid admin username or password." },
        { status: 401 }
      );
    }

    const token = signPayload({
      role: "admin",
      username,
      exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
    });

    const res = NextResponse.json({ authenticated: true, username });
    res.cookies.set(ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE);
  return res;
}
