import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      collegeName: "Electra",
      collegeLogo: "",
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("admin_settings")
      .select("key, value")
      .in("key", ["college_name", "college_logo"]);

    const map = new Map<string, string>();
    for (const row of data || []) {
      map.set(row.key as string, row.value as string);
    }

    return NextResponse.json({
      collegeName: map.get("college_name") || "Electra",
      collegeLogo: map.get("college_logo") || "",
    });
  } catch {
    return NextResponse.json({
      collegeName: "Electra",
      collegeLogo: "",
    });
  }
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const collegeName = String(body.collegeName || "Electra").trim() || "Electra";
    const collegeLogo = String(body.collegeLogo || "");

    const supabase = getSupabaseAdmin();
    const now = new Date().toISOString();

    const { error } = await supabase.from("admin_settings").upsert(
      [
        { key: "college_name", value: collegeName, updated_at: now },
        { key: "college_logo", value: collegeLogo, updated_at: now },
      ],
      { onConflict: "key" }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ collegeName, collegeLogo });
  } catch {
    return NextResponse.json(
      { error: "Failed to save college branding." },
      { status: 400 }
    );
  }
}
