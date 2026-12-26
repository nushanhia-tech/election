"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Lock, ArrowRight, Vote, ShieldCheck } from "lucide-react";

interface AdminLoginCardProps {
  onSuccess: (username: string) => void;
}

export default function AdminLoginCard({ onSuccess }: AdminLoginCardProps) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
      } else {
        onSuccess(data.username || username);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bento-card p-7 sm:p-9">
        <div className="flex items-center justify-between mb-7">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl coral-gradient flex items-center justify-center text-white shadow-sm">
              <Vote className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#1A1A1A] leading-tight">
                Electra Admin
              </h1>
              <p className="text-xs text-[#6B7280]">College Election Control</p>
            </div>
          </div>
          <Link
            href="/"
            className="text-xs font-semibold px-3.5 py-2 rounded-full bg-[#F2F3F5] text-[#1A1A1A] hover:bg-[#E5E7EB] transition"
          >
            Voting Portal
          </Link>
        </div>

        <div className="mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF724C]/10 text-[#F44E2E] text-xs font-semibold mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            Protected Admin Access
          </div>
          <h2 className="text-2xl font-bold text-[#1A1A1A]">
            Sign in to Dashboard
          </h2>
          <p className="text-sm text-[#6B7280] mt-1">
            Manage candidates, upload student rosters, and monitor live turnout.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#4B5563] mb-1.5">
              Admin Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              required
              className="w-full px-4 py-3 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] text-sm font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B5563] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                required
                className="w-full px-4 py-3 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] text-sm font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition pr-10"
              />
              <Lock className="w-4 h-4 text-[#9CA3AF] absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-medium text-red-600">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-6 rounded-full bg-[#1A1A1A] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2D2D2D] transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Verifying..." : "Enter Admin Portal"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
