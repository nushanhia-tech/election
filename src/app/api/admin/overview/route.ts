import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import {
  Candidate,
  ClassTurnout,
  ElectionOverview,
  POSITIONS,
  PositionResult,
} from "@/lib/types";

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

  const [studentsRes, candidatesRes, votesRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, admission_number, name, class_name, has_voted, voted_at")
      .order("voted_at", { ascending: false, nullsFirst: false }),
    supabase.from("candidates").select("*").order("position").order("slot"),
    supabase.from("votes").select("*"),
  ]);

  if (studentsRes.error || candidatesRes.error || votesRes.error) {
    return NextResponse.json(
      {
        error:
          studentsRes.error?.message ||
          candidatesRes.error?.message ||
          votesRes.error?.message ||
          "Database query failed",
      },
      { status: 500 }
    );
  }

  const students = studentsRes.data || [];
  const candidates = (candidatesRes.data || []) as Candidate[];
  const votes = votesRes.data || [];

  const totalStudents = students.length;
  const totalVotesCast = students.filter((s) => s.has_voted).length;
  const turnoutPercent =
    totalStudents > 0 ? (totalVotesCast / totalStudents) * 100 : 0;

  // Count votes per candidate
  const candidateVoteMap = new Map<string, number>();
  for (const v of votes) {
    if (v.president_candidate_id) {
      candidateVoteMap.set(
        v.president_candidate_id,
        (candidateVoteMap.get(v.president_candidate_id) || 0) + 1
      );
    }
    if (v.secretary_candidate_id) {
      candidateVoteMap.set(
        v.secretary_candidate_id,
        (candidateVoteMap.get(v.secretary_candidate_id) || 0) + 1
      );
    }
    if (v.treasurer_candidate_id) {
      candidateVoteMap.set(
        v.treasurer_candidate_id,
        (candidateVoteMap.get(v.treasurer_candidate_id) || 0) + 1
      );
    }
  }

  const positions: PositionResult[] = POSITIONS.map((pos) => {
    const posCandidates = candidates
      .filter((c) => c.position === pos)
      .sort((a, b) => a.slot - b.slot);
    const totalPosVotes = posCandidates.reduce(
      (sum, c) => sum + (candidateVoteMap.get(c.id) || 0),
      0
    );

    return {
      position: pos,
      totalVotes: totalPosVotes,
      candidates: posCandidates.map((c) => {
        const count = candidateVoteMap.get(c.id) || 0;
        return {
          candidateId: c.id,
          name: c.name,
          department: c.department,
          symbol: c.symbol,
          photo_url: c.photo_url,
          slot: c.slot,
          votes: count,
          percentage: totalPosVotes > 0 ? (count / totalPosVotes) * 100 : 0,
        };
      }),
    };
  });

  // Class-wise breakdown
  const classMap = new Map<
    string,
    {
      totalStudents: number;
      votedStudents: number;
      candidateVotes: Record<string, number>;
    }
  >();

  for (const s of students) {
    const cls = s.class_name || "Unassigned";
    if (!classMap.has(cls)) {
      classMap.set(cls, {
        totalStudents: 0,
        votedStudents: 0,
        candidateVotes: {},
      });
    }
    const entry = classMap.get(cls)!;
    entry.totalStudents += 1;
    if (s.has_voted) entry.votedStudents += 1;
  }

  for (const v of votes) {
    const cls = v.student_class || "Unassigned";
    if (!classMap.has(cls)) {
      classMap.set(cls, {
        totalStudents: 0,
        votedStudents: 0,
        candidateVotes: {},
      });
    }
    const entry = classMap.get(cls)!;
    for (const cid of [
      v.president_candidate_id,
      v.secretary_candidate_id,
      v.treasurer_candidate_id,
    ]) {
      if (cid) {
        entry.candidateVotes[cid] = (entry.candidateVotes[cid] || 0) + 1;
      }
    }
  }

  const classBreakdown: ClassTurnout[] = Array.from(classMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([className, data]) => ({
      className,
      totalStudents: data.totalStudents,
      votedStudents: data.votedStudents,
      turnoutPercent:
        data.totalStudents > 0
          ? (data.votedStudents / data.totalStudents) * 100
          : 0,
      candidateVotes: data.candidateVotes,
    }));

  const overview: ElectionOverview = {
    totalStudents,
    totalVotesCast,
    turnoutPercent,
    activeClassesCount: classBreakdown.length,
    positions,
    classBreakdown,
    recentVoters: students.slice(0, 8).map((s) => ({
      admission_number: s.admission_number,
      name: s.name,
      class_name: s.class_name,
      has_voted: s.has_voted,
      voted_at: s.voted_at,
    })),
  };

  return NextResponse.json({ overview, candidates });
}
