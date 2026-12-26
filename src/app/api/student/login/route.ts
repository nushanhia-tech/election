import { NextRequest, NextResponse } from "next/server";
import {
  getStudentSession,
  signPayload,
  STUDENT_COOKIE,
} from "@/lib/auth";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  isVotingEnabled,
} from "@/lib/supabase";

export async function GET() {
  const votingOpen = await isVotingEnabled();
  if (!votingOpen) {
    return NextResponse.json(
      {
        authenticated: false,
        votingClosed: true,
        error: "Voting is currently stopped by the Election Admin.",
      },
      { status: 403 }
    );
  }

  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = getSupabaseAdmin();
  const [studentRes, candidatesRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, admission_number, name, class_name, has_voted")
      .eq("id", session.studentId)
      .single(),
    supabase.from("candidates").select("*").order("position").order("slot"),
  ]);

  if (studentRes.error || !studentRes.data) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    student: studentRes.data,
    candidates: candidatesRes.data || [],
  });
}

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured yet. Please contact the Election Admin." },
      { status: 503 }
    );
  }

  const votingOpen = await isVotingEnabled();
  if (!votingOpen) {
    return NextResponse.json(
      {
        votingClosed: true,
        error:
          "Voting is currently stopped by the Election Admin. Please wait until voting is turned back on.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const admissionNumber = String(body.admission_number || "").trim();
    const loginPassword = String(body.login_password || "").trim();

    if (!admissionNumber || !loginPassword) {
      return NextResponse.json(
        { error: "Please enter both Admission Number and Login Password." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: student, error } = await supabase
      .from("students")
      .select("*")
      .eq("admission_number", admissionNumber)
      .single();

    if (error || !student) {
      return NextResponse.json(
        { error: "Invalid Admission Number or Login Password." },
        { status: 401 }
      );
    }

    if (student.login_password !== loginPassword) {
      return NextResponse.json(
        { error: "Invalid Admission Number or Login Password." },
        { status: 401 }
      );
    }

    if (student.has_voted) {
      return NextResponse.json(
        {
          error:
            "You have already voted! Duplicate voting is blocked for this Admission Number.",
        },
        { status: 403 }
      );
    }

    const { data: candidates } = await supabase
      .from("candidates")
      .select("*")
      .order("position")
      .order("slot");

    const token = signPayload({
      role: "student",
      studentId: student.id,
      admissionNumber: student.admission_number,
      name: student.name,
      className: student.class_name,
      exp: Date.now() + 1000 * 60 * 30, // 30 mins per voter session
    });

    const res = NextResponse.json({
      authenticated: true,
      student: {
        id: student.id,
        admission_number: student.admission_number,
        name: student.name,
        class_name: student.class_name,
        has_voted: student.has_voted,
      },
      candidates: candidates || [],
    });

    res.cookies.set(STUDENT_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 30,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to verify voter credentials." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(STUDENT_COOKIE);
  return res;
}
