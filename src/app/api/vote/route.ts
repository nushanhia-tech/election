import { NextRequest, NextResponse } from "next/server";
import { getStudentSession, STUDENT_COOKIE } from "@/lib/auth";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  isVotingEnabled,
} from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const votingOpen = await isVotingEnabled();
  if (!votingOpen) {
    return NextResponse.json(
      {
        votingClosed: true,
        error:
          "Voting has been stopped by the Election Admin. Your vote was not recorded.",
      },
      { status: 403 }
    );
  }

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

    // Insert vote directly; unique student_id constraint blocks duplicate votes atomically
    const { error: voteErr } = await supabase.from("votes").insert({
      student_id: session.studentId,
      student_class: session.className,
      president_candidate_id: presidentCandidateId,
      secretary_candidate_id: secretaryCandidateId,
      treasurer_candidate_id: treasurerCandidateId,
    });

    if (voteErr) {
      return NextResponse.json(
        { error: "Vote already recorded or duplicate vote blocked." },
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
      .eq("id", session.studentId);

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
