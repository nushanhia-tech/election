import { NextRequest, NextResponse } from "next/server";
import { generateStudentPassword, getAdminSession } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";

function cleanEnglishText(val: unknown): string {
  return String(val ?? "")
    .replace(/\u00C2(?=\s|$|\u00A0)/g, "")
    .replace(/[\u00A0\u200B-\u200D\uFEFF]/g, " ")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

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

  const rows = data || [];
  const longPwdRows = rows.filter(
    (s) => String(s.login_password || "").length !== 4
  );

  if (longPwdRows.length > 0) {
    await Promise.all(
      longPwdRows.map((s) => {
        const newPwd = generateStudentPassword();
        s.login_password = newPwd;
        return supabase
          .from("students")
          .update({ login_password: newPwd })
          .eq("id", s.id);
      })
    );
  }

  const cleaned = rows.map((s) => ({
    ...s,
    admission_number: cleanEnglishText(s.admission_number),
    name: cleanEnglishText(s.name),
    class_name: cleanEnglishText(s.class_name),
  }));

  return NextResponse.json({ students: cleaned });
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
        admission_number: cleanEnglishText(r.admission_number),
        name: cleanEnglishText(r.name),
        class_name: cleanEnglishText(r.class_name),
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

export async function PATCH(req: NextRequest) {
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

    // Case 1: Bulk photo upload matched by Admission Number
    if (Array.isArray(body.photos)) {
      const photos = body.photos as {
        admission_number: string;
        photo_url: string;
      }[];
      const supabase = getSupabaseAdmin();

      const { data: existingStudents, error: fetchErr } = await supabase
        .from("students")
        .select("id, admission_number");

      if (fetchErr) {
        return NextResponse.json({ error: fetchErr.message }, { status: 500 });
      }

      const admToId = new Map<string, string>();
      for (const s of existingStudents || []) {
        admToId.set(
          cleanEnglishText(s.admission_number).toLowerCase(),
          s.id as string
        );
      }

      let matched = 0;
      let unmatched = 0;
      const updates: PromiseLike<unknown>[] = [];

      for (const item of photos) {
        const key = cleanEnglishText(item.admission_number).toLowerCase();
        const studentId = admToId.get(key);
        if (studentId && item.photo_url) {
          matched += 1;
          updates.push(
            supabase
              .from("students")
              .update({ photo_url: item.photo_url })
              .eq("id", studentId)
          );
        } else {
          unmatched += 1;
        }
      }

      if (updates.length > 0) {
        await Promise.all(updates);
      }

      return NextResponse.json({ matched, unmatched });
    }

    // Case 2: Reset a Voted student back to Not Voted
    const studentId = String(body.studentId || "").trim();
    if (!studentId) {
      return NextResponse.json(
        { error: "Student ID is required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Remove the student's existing vote record so counts stay accurate
    const { error: voteDelErr } = await supabase
      .from("votes")
      .delete()
      .eq("student_id", studentId);

    if (voteDelErr) {
      return NextResponse.json({ error: voteDelErr.message }, { status: 500 });
    }

    // Reset student status to Not Voted
    const { error: updErr } = await supabase
      .from("students")
      .update({ has_voted: false, voted_at: null })
      .eq("id", studentId);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    return NextResponse.json({ reset: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to reset student voting status." },
      { status: 400 }
    );
  }
}

export async function PUT() {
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
    const supabase = getSupabaseAdmin();
    const { data: students, error } = await supabase
      .from("students")
      .select("id");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const list = students || [];
    await Promise.all(
      list.map((s) =>
        supabase
          .from("students")
          .update({ login_password: generateStudentPassword() })
          .eq("id", s.id)
      )
    );

    return NextResponse.json({ updated: list.length });
  } catch {
    return NextResponse.json(
      { error: "Failed to regenerate 4-character passwords." },
      { status: 400 }
    );
  }
}
