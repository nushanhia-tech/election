import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  isVotingEnabled,
} from "@/lib/supabase";

export async function GET() {
  const votingEnabled = await isVotingEnabled();
  return NextResponse.json({ votingEnabled });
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
    const votingEnabled = Boolean(body.votingEnabled);

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("admin_settings").upsert(
      {
        key: "voting_enabled",
        value: votingEnabled ? "true" : "false",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ votingEnabled });
  } catch {
    return NextResponse.json(
      { error: "Failed to update voting status." },
      { status: 400 }
    );
  }
}
