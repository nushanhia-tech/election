import { NextRequest, NextResponse } from "next/server";
import { generateStudentPassword, getAdminSession } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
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

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .order("class_name", { ascending: true })
    .order("admission_number", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ students: data || [] });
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
    const rawRows: {
      admission_number?: string;
      name?: string;
      class_name?: string;
    }[] = Array.isArray(body.students) ? body.students : [body];

    const normalized = rawRows
      .map((r) => ({
        admission_number: String(r.admission_number || "").trim(),
        name: String(r.name || "").trim(),
        class_name: String(r.class_name || "").trim(),
      }))
      .filter((r) => r.admission_number && r.name && r.class_name);

    if (normalized.length === 0) {
      return NextResponse.json(
        {
          error:
            "No valid student rows found. Ensure Admission Number, Name, and Class are provided.",
        },
        { status: 400 }
      );
    }

    // Deduplicate by admission_number within the uploaded batch
    const uniqueMap = new Map<
      string,
      {
        admission_number: string;
        name: string;
        class_name: string;
        login_password: string;
      }
    >();

    for (const row of normalized) {
      if (!uniqueMap.has(row.admission_number)) {
        uniqueMap.set(row.admission_number, {
          ...row,
          login_password: generateStudentPassword(),
        });
      }
    }

    const records = Array.from(uniqueMap.values());
    const supabase = getSupabaseAdmin();

    // Insert new students; if admission_number already exists, update name & class_name without overwriting existing password or vote status
    const { data: existing } = await supabase
      .from("students")
      .select("admission_number");
    const existingSet = new Set(
      (existing || []).map((e) => e.admission_number as string)
    );

    const toInsert = records.filter(
      (r) => !existingSet.has(r.admission_number)
    );
    const toUpdate = records.filter((r) =>
      existingSet.has(r.admission_number)
    );

    if (toInsert.length > 0) {
      const { error: insertErr } = await supabase
        .from("students")
        .insert(toInsert);
      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }
    }

    for (const upd of toUpdate) {
      await supabase
        .from("students")
        .update({ name: upd.name, class_name: upd.class_name })
        .eq("admission_number", upd.admission_number);
    }

    return NextResponse.json({
      inserted: toInsert.length,
      updated: toUpdate.length,
      totalProcessed: records.length,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to process student upload." },
      { status: 400 }
    );
  }
}
