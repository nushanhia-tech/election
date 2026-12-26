"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Trash2,
  X,
  ShieldAlert,
  CheckCircle2,
  KeyRound,
  Lock,
  Building2,
  Upload,
} from "lucide-react";
import { PdfBranding } from "@/lib/pdf-generator";

interface SettingsTabProps {
  onWiped: () => void;
  branding: PdfBranding;
  onBrandingUpdated: (branding: PdfBranding) => void;
}

const CONFIRM_PHRASE = "DELETE ALL DATA";

async function compressLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 200;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.clearRect(0, 0, size, size);
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => reject(new Error("Invalid logo image"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Failed to read logo file"));
    reader.readAsDataURL(file);
  });
}

export default function SettingsTab({
  onWiped,
  branding,
  onBrandingUpdated,
}: SettingsTabProps) {
  // College Logo & Branding state
  const [collegeName, setCollegeName] = useState(
    branding.collegeName || "Electra"
  );
  const [collegeLogo, setCollegeLogo] = useState(branding.collegeLogo || "");
  const [savingBrand, setSavingBrand] = useState(false);
  const [brandSuccess, setBrandSuccess] = useState("");
  const [brandError, setBrandError] = useState("");
  // Change Admin Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState("");

  // Danger Zone Wipe state
  const [modalOpen, setModalOpen] = useState(false);
  const [typedPhrase, setTypedPhrase] = useState("");
  const [wiping, setWiping] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Exact case-sensitive match required with zero spelling mistakes
  const isExactMatch = typedPhrase === CONFIRM_PHRASE;

  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    setBrandError("");
    try {
      const dataUrl = await compressLogoFile(file);
      setCollegeLogo(dataUrl);
    } catch {
      setBrandError("Could not process logo image.");
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBrand(true);
    setBrandError("");
    setBrandSuccess("");
    try {
      const res = await fetch("/api/branding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collegeName, collegeLogo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBrandError(data.error || "Failed to save branding.");
      } else {
        setBrandSuccess("College logo and name saved across portal & IDs!");
        onBrandingUpdated({
          collegeName: data.collegeName,
          collegeLogo: data.collegeLogo,
        });
      }
    } catch {
      setBrandError("Network error while saving branding.");
    } finally {
      setSavingBrand(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError("");
    setPwdSuccess("");

    if (newPassword.length < 6) {
      setPwdError("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError("New password and confirm password do not match.");
      return;
    }

    setSavingPwd(true);
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdError(data.error || "Failed to update password.");
      } else {
        setPwdSuccess("Admin password updated successfully!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setPwdError("Network error while updating password.");
    } finally {
      setSavingPwd(false);
    }
  };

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
      {/* College Logo & Branding Bento Card */}
      <div className="bento-card p-6 sm:p-8">
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#F5F6F8] flex items-center justify-center shrink-0 overflow-hidden border border-[#ECEEF2]">
            {collegeLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={collegeLogo}
                alt="College Logo"
                className="w-full h-full object-contain p-1"
              />
            ) : (
              <Building2 className="w-6 h-6 text-[#F44E2E]" />
            )}
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1A1A1A]">
              College Logo &amp; Branding
            </h2>
            <p className="text-xs text-[#6B7280] mt-1">
              Upload your College Logo to display on the Voting Portal, Admin
              Portal, and printed NUSHA Voter ID cards.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveBranding} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#4B5563] mb-1.5">
              College / Institution Name
            </label>
            <input
              type="text"
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              placeholder="e.g. Nusha Arts & Science College"
              className="w-full px-4 py-3 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] text-sm font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-xs font-semibold text-[#1A1A1A] transition cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#F44E2E]" />
              Choose College Logo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleLogoUpload(e.target.files?.[0])}
              />
            </label>

            {collegeLogo && (
              <button
                type="button"
                onClick={() => setCollegeLogo("")}
                className="px-4 py-2.5 rounded-full bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100 transition cursor-pointer"
              >
                Remove Logo
              </button>
            )}
          </div>

          {brandError && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600">
              {brandError}
            </div>
          )}

          {brandSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {brandSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={savingBrand}
            className="px-6 py-3 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold hover:bg-[#2E2E2E] transition disabled:opacity-60 cursor-pointer"
          >
            {savingBrand ? "Saving..." : "Save College Branding"}
          </button>
        </form>
      </div>

      {/* Change Admin Password Bento Card */}
      <div className="bento-card p-6 sm:p-8">
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#F5F6F8] text-[#1A1A1A] flex items-center justify-center shrink-0">
            <KeyRound className="w-6 h-6 text-[#F44E2E]" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1A1A1A]">
              Change Admin Password
            </h2>
            <p className="text-xs text-[#6B7280] mt-1">
              Update the Election Admin login password stored securely in your
              database.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#4B5563] mb-1.5">
              Current Password
            </label>
            <div className="relative">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current admin password"
                required
                className="w-full px-4 py-3 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] text-sm font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition pr-10"
              />
              <Lock className="w-4 h-4 text-[#9CA3AF] absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                required
                className="w-full px-4 py-3 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] text-sm font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                required
                className="w-full px-4 py-3 rounded-2xl bg-[#F5F6F8] border border-[#ECEEF2] text-sm font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C] focus:bg-white transition"
              />
            </div>
          </div>

          {pwdError && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600">
              {pwdError}
            </div>
          )}

          {pwdSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {pwdSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={savingPwd}
            className="px-6 py-3 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold hover:bg-[#2E2E2E] transition disabled:opacity-60 cursor-pointer"
          >
            {savingPwd ? "Updating..." : "Update Admin Password"}
          </button>
        </form>
      </div>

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
