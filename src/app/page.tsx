"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Vote,
  Lock,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  User,
  Volume2,
  ShieldCheck,
  Sparkles,
  RotateCcw,
  QrCode,
  ShieldOff,
  RefreshCw,
} from "lucide-react";
import { Candidate, POSITIONS } from "@/lib/types";
import { playNextBeep, playSubmitBeep, warmUpAudio } from "@/lib/evm-audio";

const VoterScannerModal = dynamic(
  () => import("@/components/VoterScannerModal"),
  { ssr: false }
);

interface LoggedStudent {
  id: string;
  admission_number: string;
  name: string;
  class_name: string;
  has_voted: boolean;
}

type PortalStage = "login" | "ballot" | "thankyou" | "closed";

export default function StudentVotingPortal() {
  const [stage, setStage] = useState<PortalStage>("login");
  const [checkingSession, setCheckingSession] = useState(true);

  // Login form
  const [admissionNumber, setAdmissionNumber] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [collegeName, setCollegeName] = useState("Electra");
  const [collegeLogo, setCollegeLogo] = useState("");

  // Ballot state
  const [student, setStudent] = useState<LoggedStudent | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [stepIndex, setStepIndex] = useState(0); // 0: President, 1: Secretary, 2: Treasurer
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [voteError, setVoteError] = useState("");

  const performLogin = useCallback(async (admNo: string, pwd: string) => {
    warmUpAudio();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/student/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admission_number: admNo,
          login_password: pwd,
        }),
      });
      const data = await res.json();
      if (data.votingClosed) {
        setStage("closed");
        return;
      }
      if (!res.ok) {
        setLoginError(data.error || "Invalid credentials.");
      } else {
        setStudent(data.student);
        setCandidates(data.candidates || []);
        setStepIndex(0);
        setSelections({});
        setVoteError("");
        setStage("ballot");
      }
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoggingIn(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/branding")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (b) {
          setCollegeName(b.collegeName || "Electra");
          setCollegeLogo(b.collegeLogo || "");
        }
      })
      .catch(() => {});

    fetch("/api/admin/voting-status")
      .then((r) => (r.ok ? r.json() : { votingEnabled: true }))
      .then((vs) => {
        if (vs && vs.votingEnabled === false) {
          setStage("closed");
          setCheckingSession(false);
          return true;
        }
        return false;
      })
      .then((isClosed) => {
        if (isClosed) return;

        // Check if opened via scanning a NUSHA Voter ID QR code (?a=...&p=...)
        const params = new URLSearchParams(window.location.search);
        const qrAdm = params.get("a")?.trim() || "";
        const qrPwd = params.get("p")?.trim() || "";
        if (qrAdm && qrPwd) {
          window.history.replaceState({}, "", "/");
          fetch("/api/student/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              admission_number: qrAdm,
              login_password: qrPwd,
            }),
          })
            .then(async (res) => {
              const data = await res.json();
              if (data.votingClosed) {
                setStage("closed");
                return;
              }
              if (res.ok) {
                setStudent(data.student);
                setCandidates(data.candidates || []);
                setStepIndex(0);
                setSelections({});
                setVoteError("");
                setStage("ballot");
              } else {
                setLoginError(data.error || "Invalid credentials.");
              }
            })
            .catch(() => {
              setLoginError("Network error. Please try again.");
            })
            .finally(() => setCheckingSession(false));
          return;
        }

        fetch("/api/student/login")
          .then(async (res) => {
            const data = await res.json();
            if (data.votingClosed) {
              setStage("closed");
              return;
            }
            if (res.ok && data.student && !data.student.has_voted) {
              setStudent(data.student);
              setCandidates(data.candidates || []);
              setStage("ballot");
            }
          })
          .catch(() => {})
          .finally(() => setCheckingSession(false));
      })
      .catch(() => setCheckingSession(false));
  }, []);

  const currentPosition = POSITIONS[stepIndex];

  const currentCandidates = useMemo(() => {
    return candidates
      .filter((c) => c.position === currentPosition)
      .sort((a, b) => a.slot - b.slot);
  }, [candidates, currentPosition]);

  const selectedCandidateId = selections[currentPosition] || "";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(admissionNumber, loginPassword);
  };

  const handleScannedVoterId = useCallback(
    async (admNo: string, pwd: string) => {
      setScannerOpen(false);
      setAdmissionNumber(admNo);
      setLoginPassword(pwd);
      playNextBeep();
      await performLogin(admNo, pwd);
    },
    [performLogin]
  );

  const handleNextStep = () => {
    if (!selectedCandidateId) return;
    if (stepIndex < POSITIONS.length - 1) {
      setStepIndex((prev) => prev + 1);
    }
    requestAnimationFrame(() => playNextBeep());
  };

  const handleSubmitVote = async () => {
    if (
      !selections.President ||
      !selections.Secretary ||
      !selections.Treasurer
    ) {
      setVoteError("Please select a candidate for every position.");
      return;
    }

    setSubmitting(true);
    setVoteError("");
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          presidentCandidateId: selections.President,
          secretaryCandidateId: selections.Secretary,
          treasurerCandidateId: selections.Treasurer,
        }),
      });
      const data = await res.json();
      if (data.votingClosed) {
        setStage("closed");
        return;
      }
      if (!res.ok) {
        setVoteError(data.error || "Failed to record vote.");
      } else {
        playSubmitBeep();
        setStage("thankyou");
      }
    } catch {
      setVoteError("Network error while submitting vote.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextVoter = async () => {
    await fetch("/api/student/login", { method: "DELETE" });
    setStudent(null);
    setSelections({});
    setStepIndex(0);
    setAdmissionNumber("");
    setLoginPassword("");
    setLoginError("");
    setVoteError("");
    setStage("login");
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-[#ECEEF2] border-t-[#F44E2E] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex flex-col">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {collegeLogo ? (
            <div className="w-10 h-10 rounded-2xl bg-white border border-[#ECEEF2] flex items-center justify-center overflow-hidden shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={collegeLogo}
                alt={collegeName}
                className="w-full h-full object-contain p-1"
              />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-2xl coral-gradient flex items-center justify-center text-white shadow-sm">
              <Vote className="w-5 h-5" />
            </div>
          )}
          <div>
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#1A1A1A] block leading-tight">
              {collegeName}
            </span>
            <span className="text-[11px] font-medium text-[#6B7280]">
              College Election Portal
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {student && stage === "ballot" && (
            <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#ECEEF2] text-xs font-semibold text-[#1A1A1A]">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              {student.name} ({student.class_name})
            </div>
          )}
          <Link
            href="/admin"
            className="px-4 py-2 rounded-full bg-white border border-[#ECEEF2] text-xs font-semibold text-[#1A1A1A] hover:bg-[#F2F3F5] transition"
          >
            Admin Portal
          </Link>
        </div>
      </header>

      {/* Main Centered Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        {/* STAGE 0: VOTING CLOSED BY ADMIN */}
        {stage === "closed" && (
          <div className="w-full max-w-md bento-card p-8 sm:p-10 text-center">
            <div className="w-16 h-16 rounded-3xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-5">
              <ShieldOff className="w-8 h-8" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
              Voting Portal Closed
            </h1>
            <p className="text-sm text-[#6B7280] mt-2 leading-relaxed">
              The Election Admin has currently stopped voting. Please wait until
              the Election Admin turns the Voting Portal back on.
            </p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-7 w-full py-3.5 px-6 rounded-full bg-[#1A1A1A] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2E2E2E] transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Check Voting Status
            </button>
          </div>
        )}

        {/* STAGE 1: VOTER LOGIN */}
        {stage === "login" && (
          <div className="w-full max-w-md bento-card p-7 sm:p-9">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF724C]/10 text-[#F44E2E] text-xs font-semibold mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified Student Ballot
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
              Student Voter Login
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-1.5">
              Scan your NUSHA Voter ID card or enter your Admission Number and
              4-character Login Password to cast your vote.
            </p>

            <button
              type="button"
              onClick={() => {
                warmUpAudio();
                setLoginError("");
                setScannerOpen(true);
              }}
              className="mt-5 w-full py-3.5 px-6 rounded-full coral-gradient text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-[#F44E2E]/20 hover:opacity-95 transition cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Scan NUSHA Voter ID
            </button>

            <div className="flex items-center gap-3 my-5">
              <div className="h-px flex-1 bg-[#ECEEF2]" />
              <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase">
                Or Login Manually
              </span>
              <div className="h-px flex-1 bg-[#ECEEF2]" />
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                  Admission Number
                </label>
                <input
                  type="text"
                  value={admissionNumber}
                  onChange={(e) => setAdmissionNumber(e.target.value)}
                  placeholder="e.g. ADM2026001"
                  required
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] text-sm font-semibold text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                  Login Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your voter password"
                    required
                    className="w-full px-4 py-3.5 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] text-sm font-semibold text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition pr-10"
                  />
                  <Lock className="w-4 h-4 text-[#9CA3AF] absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {loginError && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3.5 px-6 rounded-full bg-[#1A1A1A] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2D2D2D] transition disabled:opacity-60 cursor-pointer"
              >
                {loggingIn ? "Verifying..." : "Start Voting"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* STAGE 2: STEP-BY-STEP VOTING BALLOT */}
        {stage === "ballot" && (
          <div className="w-full max-w-3xl space-y-5">
            {/* Step Progress Card */}
            <div className="bento-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F44E2E] uppercase tracking-wider">
                    <Volume2 className="w-3.5 h-3.5" />
                    Step {stepIndex + 1} of {POSITIONS.length} · EVM Audio
                    Enabled
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] mt-0.5">
                    Vote for {currentPosition}
                  </h1>
                </div>

                {/* Stepper Pills */}
                <div className="flex items-center gap-1.5 bg-[#F5F6F8] p-1 rounded-full">
                  {POSITIONS.map((pos, idx) => {
                    const isCurrent = idx === stepIndex;
                    const isDone = Boolean(selections[pos]);
                    return (
                      <span
                        key={pos}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition ${
                          isCurrent
                            ? "bg-[#1A1A1A] text-white"
                            : isDone
                            ? "bg-[#FF724C]/15 text-[#F44E2E]"
                            : "text-[#9CA3AF]"
                        }`}
                      >
                        {pos}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-[#F2F3F5] overflow-hidden">
                <div
                  className="h-full rounded-full coral-gradient transition-all duration-300"
                  style={{
                    width: `${((stepIndex + 1) / POSITIONS.length) * 100}%`,
                  }}
                />
              </div>
            </div>

            {/* Candidate Selection Bento Cards */}
            {currentCandidates.length === 0 ? (
              <div className="bento-card p-10 text-center">
                <p className="text-sm font-semibold text-[#6B7280]">
                  No candidates configured for {currentPosition} yet. Please ask
                  the Election Admin to set up candidates.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {currentCandidates.map((cand) => {
                  const isSelected = selectedCandidateId === cand.id;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => {
                        warmUpAudio();
                        setSelections((prev) => ({
                          ...prev,
                          [currentPosition]: cand.id,
                        }));
                      }}
                      className={`text-left rounded-[24px] p-6 transition-all duration-200 cursor-pointer relative overflow-hidden border-2 ${
                        isSelected
                          ? "bg-white border-[#F44E2E] shadow-lg shadow-[#F44E2E]/15 scale-[1.01]"
                          : "bg-white border-[#ECEEF2] hover:border-[#D1D5DB] shadow-sm"
                      }`}
                    >
                      {/* Top Badge */}
                      <div className="flex items-center justify-between mb-5">
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                            isSelected
                              ? "coral-gradient text-white"
                              : "bg-[#F2F3F5] text-[#6B7280]"
                          }`}
                        >
                          {isSelected ? "Selected" : `Candidate ${cand.slot}`}
                        </span>

                        <div
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition ${
                            isSelected
                              ? "border-[#F44E2E] bg-[#F44E2E] text-white"
                              : "border-[#D1D5DB]"
                          }`}
                        >
                          {isSelected && <CheckCircle2 className="w-4 h-4" />}
                        </div>
                      </div>

                      {/* Candidate Photo & Info */}
                      <div className="flex flex-col items-center text-center py-2">
                        <div
                          className={`w-28 h-28 rounded-3xl overflow-hidden flex items-center justify-center mb-4 border-2 ${
                            isSelected
                              ? "border-[#FF724C]"
                              : "border-[#ECEEF2] bg-[#F5F6F8]"
                          }`}
                        >
                          {cand.photo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={cand.photo_url}
                              alt={cand.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-12 h-12 text-[#9CA3AF]" />
                          )}
                        </div>

                        <h2 className="text-xl font-extrabold text-[#1A1A1A]">
                          {cand.name}
                        </h2>
                        <p className="text-xs font-semibold text-[#6B7280] mt-1">
                          {cand.department || "College Candidate"}
                        </p>
                        {cand.symbol && (
                          <span className="mt-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F6F8] text-[11px] font-semibold text-[#1A1A1A]">
                            <Sparkles className="w-3 h-3 text-[#F44E2E]" />
                            {cand.symbol}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {voteError && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-600">
                {voteError}
              </div>
            )}

            {/* Action Bar */}
            <div className="bento-card p-4 sm:p-5 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="px-5 py-3 rounded-full bg-[#F2F3F5] text-xs font-semibold text-[#1A1A1A] flex items-center gap-1.5 hover:bg-[#E5E7EB] transition disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>

              {stepIndex < POSITIONS.length - 1 ? (
                <button
                  type="button"
                  disabled={!selectedCandidateId}
                  onClick={handleNextStep}
                  className="px-8 py-3.5 rounded-full bg-[#1A1A1A] text-white text-sm font-semibold flex items-center gap-2 hover:bg-[#2E2E2E] transition disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!selectedCandidateId || submitting}
                  onClick={handleSubmitVote}
                  className="px-8 py-3.5 rounded-full coral-gradient text-white text-sm font-bold flex items-center gap-2 shadow-md shadow-[#F44E2E]/25 hover:opacity-95 transition disabled:opacity-40 cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit Vote"}
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* STAGE 3: THANK YOU SCREEN */}
        {stage === "thankyou" && (
          <div className="w-full max-w-md bento-card p-8 sm:p-10 text-center">
            <div className="w-16 h-16 rounded-3xl coral-gradient text-white flex items-center justify-center mx-auto mb-5 shadow-lg shadow-[#F44E2E]/25">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
              Thank You for Voting!
            </h1>
            <p className="text-sm text-[#6B7280] mt-2 leading-relaxed">
              Your vote for President, Secretary, and Treasurer has been securely
              recorded. Your ballot is now locked.
            </p>

            <button
              type="button"
              onClick={handleNextVoter}
              className="mt-7 w-full py-3.5 px-6 rounded-full bg-[#1A1A1A] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2E2E2E] transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Another Election / Next Voter
            </button>
          </div>
        )}
      </main>

      {scannerOpen && (
        <VoterScannerModal
          open={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanned={handleScannedVoterId}
        />
      )}
    </div>
  );
}
