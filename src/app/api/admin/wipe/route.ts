import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";

const REQUIRED_PHRASE = "DELETE ALL DATA";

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
    const confirmation = String(body.confirmation || "");

    // Strict exact case-sensitive match
    if (confirmation !== REQUIRED_PHRASE) {
      return NextResponse.json(
        {
          error: `Confirmation phrase must match "${REQUIRED_PHRASE}" exactly.`,
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Delete in foreign-key safe order: votes -> students -> candidates
    const { error: votesErr } = await supabase
      .from("votes")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (votesErr) {
      return NextResponse.json({ error: votesErr.message }, { status: 500 });
    }

    const { error: studentsErr } = await supabase
      .from("students")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (studentsErr) {
      return NextResponse.json({ error: studentsErr.message }, { status: 500 });
    }

    const { error: candidatesErr } = await supabase
      .from("candidates")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (candidatesErr) {
      return NextResponse.json(
        { error: candidatesErr.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ wiped: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to wipe election data." },
      { status: 400 }
    );
  }
}
