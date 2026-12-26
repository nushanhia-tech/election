"use client";

import React, { useState } from "react";
import { Upload, Save, CheckCircle2, User, Sparkles } from "lucide-react";
import { Candidate, POSITIONS, Position } from "@/lib/types";

interface CandidatesTabProps {
  initialCandidates: Candidate[];
  onSaved: () => void;
}

interface EditableCandidate {
  position: Position;
  slot: 1 | 2;
  name: string;
  department: string;
  symbol: string;
  photo_url: string;
  card_theme: "charcoal" | "coral";
}

function buildInitialSlots(existing: Candidate[]): EditableCandidate[] {
  const list: EditableCandidate[] = [];
  for (const pos of POSITIONS) {
    for (const slot of [1, 2] as const) {
      const found = existing.find(
        (c) => c.position === pos && c.slot === slot
      );
      list.push({
        position: pos,
        slot,
        name: found?.name || `${pos} Candidate ${slot}`,
        department: found?.department || "",
        symbol: found?.symbol || "",
        photo_url: found?.photo_url || "",
        card_theme: found?.card_theme || (slot === 2 ? "coral" : "charcoal"),
      });
    }
  }
  return list;
}

/**
 * Compresses an uploaded image file to a 320x320 JPEG data URL for fast DB storage.
 */
async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 320;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export default function CandidatesTab({
  initialCandidates,
  onSaved,
}: CandidatesTabProps) {
  const [slots, setSlots] = useState<EditableCandidate[]>(() =>
    buildInitialSlots(initialCandidates)
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const updateSlot = (
    position: Position,
    slot: 1 | 2,
    patch: Partial<EditableCandidate>
  ) => {
    setSlots((prev) =>
      prev.map((item) =>
        item.position === position && item.slot === slot
          ? { ...item, ...patch }
          : item
      )
    );
  };

  const handlePhotoChange = async (
    position: Position,
    slot: 1 | 2,
    file?: File
  ) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      updateSlot(position, slot, { photo_url: dataUrl });
    } catch {
      setErrorMsg("Could not process the selected image file.");
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidates: slots }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save candidates.");
      } else {
        setStatusMsg("All 6 candidates saved successfully!");
        onSaved();
      }
    } catch {
      setErrorMsg("Network error while saving candidates.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bento-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#1A1A1A]">
            Candidate Setup (3 Positions × 2 Candidates)
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Configure President, Secretary, and Treasurer candidates with live
            photo previews.
          </p>
        </div>
        <button
          onClick={handleSaveAll}
          disabled={saving}
          className="px-6 py-3 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#2E2E2E] transition disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save All Candidates"}
        </button>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Positions Grid */}
      <div className="space-y-6">
        {POSITIONS.map((pos) => {
          const posSlots = slots.filter((s) => s.position === pos);
          return (
            <div key={pos} className="bento-card p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full coral-gradient" />
                  <h3 className="text-base font-bold text-[#1A1A1A]">
                    {pos} Candidates
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#F2F3F5] text-[11px] font-semibold text-[#6B7280]">
                  2 Ballot Slots
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {posSlots.map((cand) => {
                  const isCoral = cand.card_theme === "coral";
                  return (
                    <div
                      key={`${cand.position}-${cand.slot}`}
                      className="rounded-[22px] border border-[#ECEEF2] bg-[#F9FAFB] p-4 space-y-4"
                    >
                      {/* Styled Charcoal / Coral-Orange Preview Card (like My Cards in reference) */}
                      <div
                        className={`rounded-[18px] p-5 text-white relative overflow-hidden ${
                          isCoral
                            ? "coral-gradient shadow-md shadow-[#F44E2E]/20"
                            : "bg-[#1A1A1A]"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-4">
                          <span className="px-2.5 py-1 rounded-full bg-white/15 text-[10px] font-semibold tracking-wide uppercase">
                            {cand.position} · Slot {cand.slot}
                          </span>
                          <Sparkles className="w-4 h-4 text-white/70" />
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 overflow-hidden flex items-center justify-center shrink-0">
                            {cand.photo_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={cand.photo_url}
                                alt={cand.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <User className="w-7 h-7 text-white/70" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-base font-bold truncate">
                              {cand.name || "Unnamed Candidate"}
                            </div>
                            <div className="text-xs text-white/80 truncate mt-0.5">
                              {cand.department || "Class / Department"}
                            </div>
                            <div className="text-[11px] text-white/75 mt-1 font-medium">
                              Symbol: {cand.symbol || "Not set"}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Edit Controls */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">
                            Candidate Name
                          </label>
                          <input
                            type="text"
                            value={cand.name}
                            onChange={(e) =>
                              updateSlot(cand.position, cand.slot, {
                                name: e.target.value,
                              })
                            }
                            placeholder="Full Name"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#ECEEF2] text-xs font-semibold text-[#1A1A1A] focus:outline-none focus:border-[#FF724C]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">
                            Class / Department
                          </label>
                          <input
                            type="text"
                            value={cand.department}
                            onChange={(e) =>
                              updateSlot(cand.position, cand.slot, {
                                department: e.target.value,
                              })
                            }
                            placeholder="e.g. B.Sc CS - III"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#ECEEF2] text-xs font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">
                            Symbol / Motto
                          </label>
                          <input
                            type="text"
                            value={cand.symbol}
                            onChange={(e) =>
                              updateSlot(cand.position, cand.slot, {
                                symbol: e.target.value,
                              })
                            }
                            placeholder="e.g. Rising Sun"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#ECEEF2] text-xs font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C]"
                          />
                        </div>
                      </div>

                      {/* Choose Photo + Card Theme */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#ECEEF2] text-xs font-semibold text-[#1A1A1A] hover:bg-[#F2F3F5] transition cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#F44E2E]" />
                          Choose Photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handlePhotoChange(
                                cand.position,
                                cand.slot,
                                e.target.files?.[0]
                              )
                            }
                          />
                        </label>

                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-medium text-[#6B7280] mr-1">
                            Card Color:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateSlot(cand.position, cand.slot, {
                                card_theme: "charcoal",
                              })
                            }
                            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                              !isCoral
                                ? "bg-[#1A1A1A] text-white"
                                : "bg-white border border-[#ECEEF2] text-[#6B7280]"
                            }`}
                          >
                            Black
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSlot(cand.position, cand.slot, {
                                card_theme: "coral",
                              })
                            }
                            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                              isCoral
                                ? "coral-gradient text-white"
                                : "bg-white border border-[#ECEEF2] text-[#6B7280]"
                            }`}
                          >
                            Orange
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
