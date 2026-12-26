"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  LayoutGrid,
  Users,
  UserCheck,
  BarChart2,
  FileText,
  Settings,
  LogOut,
  Search,
  Bell,
  Sun,
  Moon,
  Vote,
  ExternalLink,
  RefreshCw,
  Power,
  ShieldOff,
} from "lucide-react";
import AdminLoginCard from "@/components/admin/AdminLoginCard";
import OverviewTab from "@/components/admin/OverviewTab";
import CandidatesTab from "@/components/admin/CandidatesTab";
import StudentsTab from "@/components/admin/StudentsTab";
import ResultsReportsTab from "@/components/admin/ResultsReportsTab";
import SettingsTab from "@/components/admin/SettingsTab";
import { Candidate, ElectionOverview, Student } from "@/lib/types";
import { PdfBranding } from "@/lib/pdf-generator";

type AdminTab =
  | "overview"
  | "candidates"
  | "students"
  | "results"
  | "reports"
  | "settings";

const TABS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "candidates", label: "Candidates", icon: UserCheck },
  { id: "students", label: "Students", icon: Users },
  { id: "results", label: "Results", icon: BarChart2 },
  { id: "reports", label: "Reports", icon: FileText },
  { id: "settings", label: "Settings", icon: Settings },
];

const EMPTY_OVERVIEW: ElectionOverview = {
  totalStudents: 0,
  totalVotesCast: 0,
  turnoutPercent: 0,
  activeClassesCount: 0,
  positions: [],
  classBreakdown: [],
  recentVoters: [],
};

export default function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState("Election Admin");
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [darkAccent, setDarkAccent] = useState(false);

  const [overview, setOverview] = useState<ElectionOverview>(EMPTY_OVERVIEW);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [branding, setBranding] = useState<PdfBranding>({
    collegeName: "Electra",
    collegeLogo: "",
  });
  const [votingEnabled, setVotingEnabled] = useState(true);
  const [togglingVoting, setTogglingVoting] = useState(false);
  const [dbError, setDbError] = useState("");
  const [loadingData, setLoadingData] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoadingData(true);
    setDbError("");
    try {
      const [ovRes, stRes, brRes, vsRes] = await Promise.all([
        fetch("/api/admin/overview"),
        fetch("/api/admin/students"),
        fetch("/api/branding"),
        fetch("/api/admin/voting-status"),
      ]);

      if (vsRes.ok) {
        const vsData = await vsRes.json();
        setVotingEnabled(vsData.votingEnabled !== false);
      }

      if (brRes.ok) {
        const brData = await brRes.json();
        setBranding({
          collegeName: brData.collegeName || "Electra",
          collegeLogo: brData.collegeLogo || "",
        });
      }

      if (ovRes.status === 503 || stRes.status === 503) {
        setDbError(
          "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local (or Vercel Environment Variables) and run supabase/schema.sql."
        );
        return;
      }

      if (ovRes.ok) {
        const ovData = await ovRes.json();
        setOverview(ovData.overview || EMPTY_OVERVIEW);
        setCandidates(ovData.candidates || []);
      }
      if (stRes.ok) {
        const stData = await stRes.json();
        setStudents(stData.students || []);
      }
    } catch {
      setDbError("Unable to load dashboard data.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/login")
      .then((res) => {
        if (res.ok) return res.json();
        throw new Error("unauthenticated");
      })
      .then((data) => {
        setAuthenticated(true);
        if (data.username) setAdminUser(data.username);
        loadDashboardData();
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setAuthChecked(true));
  }, [loadDashboardData]);

  const handleLogout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuthenticated(false);
  };

  const handleToggleVoting = async () => {
    setTogglingVoting(true);
    try {
      const nextState = !votingEnabled;
      const res = await fetch("/api/admin/voting-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ votingEnabled: nextState }),
      });
      if (res.ok) {
        const data = await res.json();
        setVotingEnabled(Boolean(data.votingEnabled));
      }
    } finally {
      setTogglingVoting(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-[#ECEEF2] border-t-[#F44E2E] animate-spin" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AdminLoginCard
        onSuccess={(username) => {
          setAdminUser(username);
          setAuthenticated(true);
          loadDashboardData();
        }}
      />
    );
  }

  return (
    <div
      className={`min-h-screen transition-colors pb-24 lg:pb-10 ${
        darkAccent ? "bg-[#ECEEF2]" : "bg-[#F5F6F8]"
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-5">
        {/* Top Navigation Bar */}
        <header className="flex items-center justify-between gap-4 mb-6">
          {/* Brand Logo */}
          <div className="flex items-center gap-3">
            {branding.collegeLogo ? (
              <div className="w-10 h-10 rounded-2xl bg-white border border-[#ECEEF2] flex items-center justify-center overflow-hidden shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={branding.collegeLogo}
                  alt={branding.collegeName || "College Logo"}
                  className="w-full h-full object-contain p-1"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-2xl coral-gradient flex items-center justify-center text-white shadow-sm">
                <Vote className="w-5 h-5" />
              </div>
            )}
            <span className="text-lg font-extrabold tracking-tight text-[#1A1A1A]">
              {branding.collegeName || "Electra"}
            </span>
          </div>

          {/* Centered Horizontal White Pill Navigation */}
          <nav className="hidden lg:flex items-center gap-1 bg-white border border-[#ECEEF2] rounded-full p-1.5 shadow-sm">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-[#1A1A1A] text-white shadow-sm"
                      : "text-[#6B7280] hover:text-[#1A1A1A]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Action Icons + Admin Profile Pill */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#ECEEF2] text-xs font-semibold text-[#1A1A1A] hover:bg-[#F2F3F5] transition"
            >
              Voting Portal
              <ExternalLink className="w-3.5 h-3.5 text-[#F44E2E]" />
            </Link>

            <button
              type="button"
              onClick={loadDashboardData}
              title="Refresh live data"
              className="w-10 h-10 rounded-full bg-white border border-[#ECEEF2] flex items-center justify-center text-[#1A1A1A] hover:bg-[#F2F3F5] transition cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${loadingData ? "animate-spin" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("students")}
              title="Search students"
              className="hidden sm:flex w-10 h-10 rounded-full bg-white border border-[#ECEEF2] items-center justify-center text-[#1A1A1A] hover:bg-[#F2F3F5] transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("results")}
              title="Live turnout"
              className="hidden sm:flex w-10 h-10 rounded-full bg-white border border-[#ECEEF2] items-center justify-center text-[#1A1A1A] hover:bg-[#F2F3F5] transition relative cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span className="w-2 h-2 rounded-full bg-[#F44E2E] absolute top-2.5 right-2.5" />
            </button>

            <div className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-white border border-[#ECEEF2]">
              <div className="w-7 h-7 rounded-full coral-gradient text-white text-xs font-bold flex items-center justify-center uppercase">
                {adminUser.slice(0, 1)}
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-xs font-bold text-[#1A1A1A]">
                  Election Admin
                </div>
                <div className="text-[10px] text-[#6B7280]">{adminUser}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="lg:hidden px-3.5 py-2.5 rounded-full bg-white border border-[#ECEEF2] text-red-600 hover:bg-red-50 flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Main Workspace: Slim Floating Left Sidebar + Content */}
        <div className="flex gap-6 items-start">
          {/* Slim Floating Left Icon Sidebar (Desktop) */}
          <aside className="hidden lg:flex flex-col items-center justify-between bg-white border border-[#ECEEF2] rounded-full py-3 px-2 shadow-sm sticky top-6 min-h-[560px]">
            {/* Light/Dark Toggle */}
            <div className="flex flex-col items-center gap-1 bg-[#F5F6F8] p-1 rounded-full">
              <button
                type="button"
                onClick={() => setDarkAccent(false)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                  !darkAccent
                    ? "bg-white text-[#1A1A1A] shadow-sm"
                    : "text-[#9CA3AF]"
                }`}
              >
                <Sun className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDarkAccent(true)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                  darkAccent
                    ? "bg-[#1A1A1A] text-white shadow-sm"
                    : "text-[#9CA3AF]"
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>
            </div>

            {/* Nav Icons */}
            <div className="flex flex-col items-center gap-2 my-4">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    title={tab.label}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition cursor-pointer ${
                      active
                        ? "bg-[#1A1A1A] text-white shadow-md"
                        : "text-[#6B7280] hover:bg-[#F2F3F5] hover:text-[#1A1A1A]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="w-10 h-10 rounded-full bg-[#F5F6F8] text-[#6B7280] hover:bg-red-50 hover:text-red-600 flex items-center justify-center transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 min-w-0">
            {/* Greeting Header + Voting Portal On/Off Control */}
            <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A] tracking-tight">
                  Good morning, Election Admin
                </h1>
                <p className="text-sm text-[#6B7280] mt-1">
                  Manage candidates, monitor live votes, and track campus
                  turnout.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold border ${
                    votingEnabled
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                      : "bg-red-50 border-red-200 text-red-700"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      votingEnabled
                        ? "bg-emerald-500 animate-pulse"
                        : "bg-red-500"
                    }`}
                  />
                  {votingEnabled ? "Voting Portal: ON" : "Voting Portal: BLOCKED"}
                </div>

                <button
                  type="button"
                  disabled={togglingVoting}
                  onClick={handleToggleVoting}
                  className={`px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 transition shadow-sm cursor-pointer disabled:opacity-60 ${
                    votingEnabled
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white"
                  }`}
                >
                  {votingEnabled ? (
                    <>
                      <ShieldOff className="w-3.5 h-3.5" />
                      {togglingVoting ? "Stopping..." : "Stop Voting (Turn Off)"}
                    </>
                  ) : (
                    <>
                      <Power className="w-3.5 h-3.5" />
                      {togglingVoting ? "Starting..." : "Turn On Voting"}
                    </>
                  )}
                </button>

                <Link
                  href="/"
                  className="sm:hidden inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold"
                >
                  Voting Portal
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {dbError && (
              <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                <strong>Database Setup Required:</strong> {dbError}
              </div>
            )}

            {activeTab === "overview" && (
              <OverviewTab
                overview={overview}
                students={students}
                onNavigateTab={(t) => setActiveTab(t)}
              />
            )}

            {activeTab === "candidates" && (
              <CandidatesTab
                key={candidates.map((c) => `${c.id}-${c.name}`).join("|")}
                initialCandidates={candidates}
                onSaved={loadDashboardData}
              />
            )}

            {activeTab === "students" && (
              <StudentsTab
                students={students}
                onRefresh={loadDashboardData}
                branding={branding}
              />
            )}

            {activeTab === "results" && (
              <ResultsReportsTab
                overview={overview}
                candidates={candidates}
                mode="results"
                branding={branding}
              />
            )}

            {activeTab === "reports" && (
              <ResultsReportsTab
                overview={overview}
                candidates={candidates}
                mode="reports"
                branding={branding}
              />
            )}

            {activeTab === "settings" && (
              <SettingsTab
                onWiped={loadDashboardData}
                branding={branding}
                onBrandingUpdated={setBranding}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-3 left-3 right-3 z-40 bg-white/95 backdrop-blur-md border border-[#ECEEF2] rounded-full px-2 py-1.5 shadow-lg flex items-center justify-around">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center px-3 py-1.5 rounded-full text-[10px] font-semibold transition cursor-pointer ${
                active
                  ? "bg-[#1A1A1A] text-white"
                  : "text-[#6B7280]"
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
