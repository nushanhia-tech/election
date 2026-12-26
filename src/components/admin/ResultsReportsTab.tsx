"use client";

import React from "react";
import { Download, Trophy, BarChart3, PieChart, User } from "lucide-react";
import { Candidate, ElectionOverview } from "@/lib/types";
import { generateElectionReportPdf, PdfBranding } from "@/lib/pdf-generator";

interface ResultsReportsTabProps {
  overview: ElectionOverview;
  candidates: Candidate[];
  mode: "results" | "reports";
  branding?: PdfBranding;
}

export default function ResultsReportsTab({
  overview,
  candidates,
  mode,
  branding,
}: ResultsReportsTabProps) {
  const orderedCandidates = [...candidates].sort((a, b) => {
    const order = { President: 0, Secretary: 1, Treasurer: 2 };
    return order[a.position] - order[b.position] || a.slot - b.slot;
  });

  return (
    <div className="space-y-6">
      {/* Header + Full Report PDF CTA */}
      <div className="bento-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#1A1A1A]">
            {mode === "results"
              ? "Live Election Results & Analytics"
              : "Official Election Reports"}
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Point-wise vote counts, visual vote charts, and class-wise candidate
            breakdown.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            generateElectionReportPdf(overview, candidates, branding)
          }
          className="px-6 py-3 rounded-full coral-gradient text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-[#F44E2E]/20 hover:opacity-95 transition cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download Full Election Report PDF
        </button>
      </div>

      {/* Position-wise Point & Graph Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {overview.positions.map((pos) => {
          const c1 = pos.candidates[0];
          const pct1 = c1 ? c1.percentage : 50;
          const winnerId =
            pos.totalVotes > 0 && pos.candidates.length > 0
              ? [...pos.candidates].sort((a, b) => b.votes - a.votes)[0]
                  .candidateId
              : null;

          return (
            <div
              key={pos.position}
              className="bento-card p-6 flex flex-col justify-between gap-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                    Position
                  </span>
                  <h3 className="text-lg font-bold text-[#1A1A1A]">
                    {pos.position}
                  </h3>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-[#F2F3F5] text-xs font-bold text-[#1A1A1A]">
                  {pos.totalVotes} votes
                </span>
              </div>

              {/* Donut / Pie Chart + Rounded Bar Visual */}
              <div className="flex items-center gap-5 py-2">
                <div
                  className="w-24 h-24 rounded-full shrink-0 relative flex items-center justify-center"
                  style={{
                    background:
                      pos.totalVotes > 0
                        ? `conic-gradient(#F44E2E 0% ${pct1}%, #1A1A1A ${pct1}% 100%)`
                        : "#F2F3F5",
                  }}
                >
                  <div className="w-14 h-14 rounded-full bg-white flex flex-col items-center justify-center shadow-inner">
                    <PieChart className="w-3.5 h-3.5 text-[#6B7280]" />
                    <span className="text-[10px] font-bold text-[#1A1A1A]">
                      {pos.totalVotes}
                    </span>
                  </div>
                </div>

                {/* Vertical Rounded Bars */}
                <div className="flex-1 flex items-end justify-center gap-4 h-24">
                  {pos.candidates.map((cand, idx) => {
                    const barHeight = Math.max(
                      12,
                      Math.round(cand.percentage)
                    );
                    return (
                      <div
                        key={cand.candidateId}
                        className="flex flex-col items-center gap-1.5 h-full justify-end flex-1"
                      >
                        <span className="text-[10px] font-bold text-[#1A1A1A]">
                          {cand.votes}
                        </span>
                        <div
                          className={`w-full max-w-[36px] rounded-xl transition-all duration-500 ${
                            idx === 0 ? "coral-striped" : "bg-[#1A1A1A]"
                          }`}
                          style={{ height: `${barHeight * 0.7}%` }}
                        />
                        <span className="text-[10px] font-semibold text-[#6B7280] truncate max-w-[60px]">
                          {cand.name.split(" ")[0]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Point-wise Candidate Rows */}
              <div className="space-y-3 pt-2 border-t border-[#ECEEF2]">
                {pos.candidates.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF]">
                    No candidates configured for {pos.position}.
                  </p>
                ) : (
                  pos.candidates.map((cand, idx) => {
                    const isWinner = winnerId === cand.candidateId;
                    return (
                      <div key={cand.candidateId} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-[#F2F3F5] overflow-hidden flex items-center justify-center shrink-0">
                              {cand.photo_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={cand.photo_url}
                                  alt={cand.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <User className="w-4 h-4 text-[#6B7280]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#1A1A1A] truncate flex items-center gap-1.5">
                                {cand.name}
                                {isWinner && (
                                  <Trophy className="w-3.5 h-3.5 text-[#F44E2E] shrink-0" />
                                )}
                              </div>
                              <div className="text-[10px] text-[#6B7280] truncate">
                                {cand.department || "General"}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-extrabold text-[#1A1A1A]">
                              {cand.votes} pts
                            </div>
                            <div className="text-[10px] font-semibold text-[#6B7280]">
                              {cand.percentage.toFixed(1)}%
                            </div>
                          </div>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#F2F3F5] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              idx === 0 ? "coral-gradient" : "bg-[#1A1A1A]"
                            }`}
                            style={{ width: `${cand.percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Class-wise Result Breakdown Table */}
      <div className="bento-card p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-[#1A1A1A] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#F44E2E]" />
              Class-wise Result Breakdown
            </h3>
            <p className="text-xs text-[#6B7280]">
              Exact votes received by each candidate from every class.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#ECEEF2] text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">Turnout</th>
                {orderedCandidates.map((c) => (
                  <th key={c.id} className="py-3 px-3 text-center">
                    <div className="text-[#1A1A1A] font-bold">
                      {c.name.split(" ")[0]}
                    </div>
                    <div className="text-[10px] text-[#9CA3AF] font-medium">
                      {c.position}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F3F5] text-xs">
              {overview.classBreakdown.length === 0 ? (
                <tr>
                  <td
                    colSpan={2 + orderedCandidates.length}
                    className="py-8 text-center text-[#9CA3AF] font-medium"
                  >
                    No class data available yet.
                  </td>
                </tr>
              ) : (
                overview.classBreakdown.map((cls) => (
                  <tr
                    key={cls.className}
                    className="hover:bg-[#F9FAFB] transition-colors"
                  >
                    <td className="py-3.5 px-3 font-bold text-[#1A1A1A]">
                      {cls.className}
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F2F3F5] text-[#1A1A1A] font-semibold text-[11px]">
                        {cls.votedStudents}/{cls.totalStudents} (
                        {cls.turnoutPercent.toFixed(0)}%)
                      </span>
                    </td>
                    {orderedCandidates.map((c) => (
                      <td
                        key={c.id}
                        className="py-3.5 px-3 text-center font-mono font-bold text-[#1A1A1A]"
                      >
                        {cls.candidateVotes[c.id] || 0}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
