import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { POSITIONS, Position } from "@/lib/types";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured. Add environment variables." },
      { status: 503 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("candidates")
    .select("*")
    .order("position")
    .order("slot");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ candidates: data || [] });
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
    const items = Array.isArray(body.candidates) ? body.candidates : [body];

    const payload = items.map(
      (c: {
        position: Position;
        slot: number;
        name: string;
        department?: string;
        symbol?: string;
        photo_url?: string;
        card_theme?: "charcoal" | "coral";
      }) => {
        if (!POSITIONS.includes(c.position) || ![1, 2].includes(Number(c.slot))) {
          throw new Error("Invalid candidate position or slot.");
        }
        return {
          position: c.position,
          slot: Number(c.slot),
          name: String(c.name || "").trim() || `Candidate ${c.slot}`,
          department: String(c.department || "").trim(),
          symbol: String(c.symbol || "").trim(),
          photo_url: String(c.photo_url || ""),
          card_theme:
            c.card_theme === "coral" || c.slot === 2 ? "coral" : "charcoal",
        };
      }
    );

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("candidates")
      .upsert(payload, { onConflict: "position,slot" })
      .select("*");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ candidates: data || [] });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save candidates.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
