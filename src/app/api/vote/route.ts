import { NextRequest, NextResponse } from "next/server";
import { getStudentSession, STUDENT_COOKIE } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Your voting session expired. Please log in again." },
      { status: 401 }
    );
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const presidentCandidateId = String(body.presidentCandidateId || "");
    const secretaryCandidateId = String(body.secretaryCandidateId || "");
    const treasurerCandidateId = String(body.treasurerCandidateId || "");

    if (
      !presidentCandidateId ||
      !secretaryCandidateId ||
      !treasurerCandidateId
    ) {
      return NextResponse.json(
        { error: "Please select a candidate for all 3 positions." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Verify student hasn't already voted
    const { data: student, error: studentErr } = await supabase
      .from("students")
      .select("id, class_name, has_voted")
      .eq("id", session.studentId)
      .single();

    if (studentErr || !student) {
      return NextResponse.json(
        { error: "Student record not found." },
        { status: 404 }
      );
    }

    if (student.has_voted) {
      return NextResponse.json(
        { error: "Vote already recorded for this student." },
        { status: 403 }
      );
    }

    // Insert vote (unique student_id constraint prevents race-condition double vote)
    const { error: voteErr } = await supabase.from("votes").insert({
      student_id: student.id,
      student_class: student.class_name,
      president_candidate_id: presidentCandidateId,
      secretary_candidate_id: secretaryCandidateId,
      treasurer_candidate_id: treasurerCandidateId,
    });

    if (voteErr) {
      return NextResponse.json(
        { error: "Failed to record vote. Duplicate vote blocked." },
        { status: 409 }
      );
    }

    // Mark student as voted
    await supabase
      .from("students")
      .update({
        has_voted: true,
        voted_at: new Date().toISOString(),
      })
      .eq("id", student.id);

    const res = NextResponse.json({ success: true });
    res.cookies.delete(STUDENT_COOKIE);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Invalid vote submission." },
      { status: 400 }
    );
  }
}
