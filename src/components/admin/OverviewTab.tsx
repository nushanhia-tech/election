"use client";

import React, { useMemo, useState } from "react";
import {
  Users,
  Vote,
  TrendingUp,
  Layers,
  Search,
  SlidersHorizontal,
  ArrowUpRight,
} from "lucide-react";
import { ElectionOverview, Student } from "@/lib/types";

interface OverviewTabProps {
  overview: ElectionOverview;
  students: Student[];
  onNavigateTab: (tab: "candidates" | "students" | "results") => void;
}

export default function OverviewTab({
  overview,
  students,
  onNavigateTab,
}: OverviewTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "voted" | "pending">(
    "all"
  );
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => {
        if (statusFilter === "voted" && !s.has_voted) return false;
        if (statusFilter === "pending" && s.has_voted) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            s.admission_number.toLowerCase().includes(q) ||
            s.class_name.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 7);
  }, [students, search, statusFilter]);

  const chartClasses = overview.classBreakdown.slice(0, 8);
  const maxClassStudents = Math.max(
    1,
    ...chartClasses.map((c) => c.totalStudents)
  );

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      {/* Top Bento Row: Left Summary + 2x2 KPI Grid + Rounded Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Turnout Summary + Progress Card */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          <div className="bento-card p-6 flex flex-col justify-between flex-1">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider">
                  Live Election Ballot
                </p>
                <div className="text-4xl font-extrabold text-[#1A1A1A] mt-2 tracking-tight">
                  {overview.totalVotesCast.toLocaleString()}
                </div>
                <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                  <span>{overview.turnoutPercent.toFixed(1)}%</span>
                  <span className="text-emerald-600/80 font-medium">
                    campus turnout
                  </span>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-[#F2F3F5] text-xs font-semibold text-[#1A1A1A]">
                2026 Poll
              </span>
            </div>

            <div className="flex items-center gap-2.5 mt-6">
              <button
                onClick={() => onNavigateTab("results")}
                className="flex-1 py-3 px-4 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold hover:bg-[#2E2E2E] transition cursor-pointer"
              >
                View Results
              </button>
              <button
                onClick={() => onNavigateTab("candidates")}
                className="flex-1 py-3 px-4 rounded-full bg-[#F2F3F5] text-[#1A1A1A] text-xs font-semibold hover:bg-[#E5E7EB] transition cursor-pointer"
              >
                Candidates
              </button>
            </div>
          </div>

          {/* Turnout Progress Card */}
          <div className="bento-card p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#1A1A1A]">
                Campus Turnout Progress
              </h3>
              <span className="text-xs font-bold text-[#F44E2E]">
                {overview.turnoutPercent.toFixed(0)}%
              </span>
            </div>
            <div className="w-full h-3.5 rounded-full track-striped overflow-hidden p-0.5">
              <div
                className="h-full rounded-full coral-striped transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.max(4, overview.turnoutPercent))}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between mt-3 text-xs text-[#6B7280] font-medium">
              <span>
                <strong className="text-[#1A1A1A]">
                  {overview.totalVotesCast}
                </strong>{" "}
                votes cast
              </span>
              <span>
                of{" "}
                <strong className="text-[#1A1A1A]">
                  {overview.totalStudents}
                </strong>{" "}
                students
              </span>
            </div>
          </div>
        </div>

        {/* Center: 2x2 KPI Stat Grid */}
        <div className="lg:col-span-4 grid grid-cols-2 gap-4">
          {/* Featured Coral-Orange KPI Card */}
          <div className="coral-gradient rounded-[22px] p-5 text-white flex flex-col justify-between shadow-md shadow-[#F44E2E]/20 min-h-[148px]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/90">
                Total Votes Cast
              </span>
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                <Vote className="w-4 h-4 text-white" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-extrabold tracking-tight">
                {overview.totalVotesCast}
              </div>
              <div className="text-[11px] font-medium text-white/85 mt-1 flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5" />
                Live verified ballots
              </div>
            </div>
          </div>

          {/* White KPI Card 2 */}
          <div className="bento-card p-5 flex flex-col justify-between min-h-[148px]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6B7280]">
                Registered Students
              </span>
              <div className="w-8 h-8 rounded-full bg-[#F2F3F5] flex items-center justify-center">
                <Users className="w-4 h-4 text-[#1A1A1A]" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
                {overview.totalStudents}
              </div>
              <div className="text-[11px] font-semibold text-emerald-600 mt-1">
                Eligible voters
              </div>
            </div>
          </div>

          {/* White KPI Card 3 */}
          <div className="bento-card p-5 flex flex-col justify-between min-h-[148px]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6B7280]">
                Voter Turnout
              </span>
              <div className="w-8 h-8 rounded-full bg-[#F2F3F5] flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-[#1A1A1A]" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
                {overview.turnoutPercent.toFixed(1)}%
              </div>
              <div className="text-[11px] font-semibold text-[#F44E2E] mt-1">
                {overview.totalStudents - overview.totalVotesCast} pending
              </div>
            </div>
          </div>

          {/* White KPI Card 4 */}
          <div className="bento-card p-5 flex flex-col justify-between min-h-[148px]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6B7280]">
                Active Classes
              </span>
              <div className="w-8 h-8 rounded-full bg-[#F2F3F5] flex items-center justify-center">
                <Layers className="w-4 h-4 text-[#1A1A1A]" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
                {overview.activeClassesCount}
              </div>
              <div className="text-[11px] font-semibold text-emerald-600 mt-1">
                3 positions open
              </div>
            </div>
          </div>
        </div>

        {/* Right: Rounded Bar Chart Card */}
        <div className="lg:col-span-4 bento-card p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#1A1A1A]">
                Class-wise Turnout
              </h3>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Voted vs. remaining students per class
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="flex items-center gap-1.5 text-[#1A1A1A]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F44E2E]" />
                Voted
              </span>
              <span className="flex items-center gap-1.5 text-[#1A1A1A]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1A1A1A]" />
                Total
              </span>
            </div>
          </div>

          {chartClasses.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#9CA3AF] py-10">
              Upload students to view class-wise turnout bars.
            </div>
          ) : (
            <div className="flex items-end justify-between gap-2.5 h-44 pt-4">
              {chartClasses.map((cls) => {
                const totalHeightPct = Math.max(
                  12,
                  (cls.totalStudents / maxClassStudents) * 100
                );
                const votedHeightPct =
                  cls.totalStudents > 0
                    ? Math.max(
                        cls.votedStudents > 0 ? 12 : 0,
                        (cls.votedStudents / maxClassStudents) * 100
                      )
                    : 0;
                return (
                  <div
                    key={cls.className}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                    title={`${cls.className}: ${cls.votedStudents}/${cls.totalStudents} voted`}
                  >
                    <div className="w-full max-w-[34px] flex flex-col items-center justify-end gap-1 h-full">
                      {votedHeightPct > 0 && (
                        <div
                          className="w-full rounded-xl coral-striped transition-all duration-500"
                          style={{ height: `${votedHeightPct * 0.55}%` }}
                        />
                      )}
                      <div
                        className="w-full rounded-xl bg-[#1A1A1A] transition-all duration-500"
                        style={{ height: `${totalHeightPct * 0.45}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-[#6B7280] truncate max-w-[44px]">
                      {cls.className}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Clean Data Table Card */}
      <div className="bento-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base font-bold text-[#1A1A1A]">
              Voter Activity &amp; Status
            </h3>
            <p className="text-xs text-[#6B7280]">
              Quick status check across registered campus voters
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or ID..."
                className="w-full pl-9 pr-4 py-2 rounded-full bg-[#F5F6F8] border border-[#ECEEF2] text-xs font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition"
              />
            </div>
            <button
              onClick={() =>
                setStatusFilter((prev) =>
                  prev === "all"
                    ? "voted"
                    : prev === "voted"
                    ? "pending"
                    : "all"
                )
              }
              className="px-4 py-2 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-xs font-semibold text-[#1A1A1A] flex items-center gap-1.5 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {statusFilter === "all"
                ? "Filter: All"
                : statusFilter === "voted"
                ? "Voted"
                : "Not Voted"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#ECEEF2] text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                <th className="py-3 px-3 w-10"></th>
                <th className="py-3 px-3">Admission No.</th>
                <th className="py-3 px-3">Student Name</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Voted At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F3F5] text-xs">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-[#9CA3AF] font-medium"
                  >
                    No students match your search.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-[#F9FAFB] transition-colors"
                  >
                    <td className="py-3.5 px-3">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedIds[s.id])}
                        onChange={() => toggleRow(s.id)}
                        className="w-4 h-4 rounded accent-[#1A1A1A] cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-3 font-mono font-semibold text-[#1A1A1A]">
                      {s.admission_number}
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-[#1A1A1A]">
                      {s.name}
                    </td>
                    <td className="py-3.5 px-3 text-[#6B7280] font-medium">
                      {s.class_name}
                    </td>
                    <td className="py-3.5 px-3">
                      {s.has_voted ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Voted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold text-[11px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          Not Voted
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right text-[#6B7280]">
                      {s.voted_at
                        ? new Date(s.voted_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </td>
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
