"use client";

import React, { useState } from "react";
import { AlertTriangle, Trash2, X, ShieldAlert, CheckCircle2 } from "lucide-react";

interface SettingsTabProps {
  onWiped: () => void;
}

const CONFIRM_PHRASE = "DELETE ALL DATA";

export default function SettingsTab({ onWiped }: SettingsTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [typedPhrase, setTypedPhrase] = useState("");
  const [wiping, setWiping] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Exact case-sensitive match required with zero spelling mistakes
  const isExactMatch = typedPhrase === CONFIRM_PHRASE;

  const handleWipe = async () => {
    if (!isExactMatch) return;
    setWiping(true);
    setError("");
    try {
      const res = await fetch("/api/admin/wipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: typedPhrase }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to wipe data.");
      } else {
        setModalOpen(false);
        setTypedPhrase("");
        setSuccess(
          "All students, candidates, and vote records have been permanently deleted."
        );
        onWiped();
      }
    } catch {
      setError("Network error while deleting data.");
    } finally {
      setWiping(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {success}
        </div>
      )}

      {/* Danger Zone Bento Card */}
      <div className="bento-card p-6 sm:p-8 border-red-200/80">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold uppercase tracking-wider mb-2">
              Danger Zone
            </span>
            <h2 className="text-lg font-bold text-[#1A1A1A]">
              Remove All Election Data
            </h2>
            <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">
              This action permanently wipes all uploaded students, auto-generated
              passwords, candidate profiles, photos, and recorded votes from
              Supabase. Use this only when resetting for a brand-new election.
            </p>

            <button
              type="button"
              onClick={() => {
                setTypedPhrase("");
                setError("");
                setModalOpen(true);
              }}
              className="mt-5 px-6 py-3 rounded-full bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-red-700 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Remove All Data
            </button>
          </div>
        </div>
      </div>

      {/* Strict Confirmation Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1A1A1A]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bento-card p-6 sm:p-7 relative">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-8 h-8 rounded-full bg-[#F2F3F5] flex items-center justify-center text-[#6B7280] hover:text-[#1A1A1A] absolute right-5 top-5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-[#1A1A1A]">
              Confirm Permanent Deletion
            </h3>
            <p className="text-xs text-[#6B7280] mt-1.5 leading-relaxed">
              To prevent accidental data loss, type the exact phrase{" "}
              <code className="px-2 py-0.5 rounded bg-red-50 text-red-700 font-mono font-bold">
                {CONFIRM_PHRASE}
              </code>{" "}
              below (case-sensitive, zero spelling mistakes).
            </p>

            <div className="mt-4">
              <input
                type="text"
                value={typedPhrase}
                onChange={(e) => setTypedPhrase(e.target.value)}
                placeholder={`Type "${CONFIRM_PHRASE}"`}
                autoFocus
                className="w-full px-4 py-3 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] font-mono text-sm font-bold text-[#1A1A1A] focus:outline-none focus:border-red-500"
              />
            </div>

            {error && (
              <div className="mt-3 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-medium">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-5 py-2.5 rounded-full bg-[#F2F3F5] text-xs font-semibold text-[#1A1A1A] hover:bg-[#E5E7EB] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!isExactMatch || wiping}
                onClick={handleWipe}
                className="px-5 py-2.5 rounded-full bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                {wiping ? "Deleting..." : "Confirm & Delete Everything"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
