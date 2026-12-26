"use client";

import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import {
  FileSpreadsheet,
  Search,
  Download,
  Copy,
  Check,
  Plus,
  FileDown,
  RotateCcw,
  KeyRound,
  IdCard,
  ImagePlus,
  User,
} from "lucide-react";
import { Student } from "@/lib/types";
import {
  generateVoterIdCardsPdf,
  generateVoterListPdf,
  PdfBranding,
} from "@/lib/pdf-generator";

interface StudentsTabProps {
  students: Student[];
  onRefresh: () => void;
  branding?: PdfBranding;
}

export default function StudentsTab({
  students,
  onRefresh,
  branding,
}: StudentsTabProps) {
  const [search, setSearch] = useState("");
  const [selectedClass, setSelectedClass] = useState("ALL");
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [regeneratingPwds, setRegeneratingPwds] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoProgress, setPhotoProgress] = useState("");

  // Single student quick add
  const [admNo, setAdmNo] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentClass, setStudentClass] = useState("");

  const classes = useMemo(() => {
    const set = new Set(students.map((s) => s.class_name));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (selectedClass !== "ALL" && s.class_name !== selectedClass) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.admission_number.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.class_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, selectedClass, search]);

  const cleanEnglishText = (val: unknown): string => {
    return String(val ?? "")
      .replace(/\u00C2(?=\s|$|\u00A0)/g, "")
      .replace(/[\u00A0\u200B-\u200D\uFEFF]/g, " ")
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  };

  const handleBulkFile = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setFeedback("");
    setError("");
    try {
      const buffer = await file.arrayBuffer();
      const isCsv = file.name.toLowerCase().endsWith(".csv");
      const workbook = isCsv
        ? XLSX.read(new TextDecoder("utf-8").decode(buffer), { type: "string" })
        : XLSX.read(buffer, { type: "array", codepage: 65001 });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        firstSheet,
        { defval: "" }
      );

      const mapped = rows
        .map((row) => {
          const normalizedKeys: Record<string, string> = {};
          for (const [k, v] of Object.entries(row)) {
            normalizedKeys[k.trim().toLowerCase().replace(/[^a-z0-9]/g, "")] =
              cleanEnglishText(v);
          }
          const admission_number =
            normalizedKeys["admissionnumber"] ||
            normalizedKeys["admissionno"] ||
            normalizedKeys["admno"] ||
            normalizedKeys["id"] ||
            "";
          const name =
            normalizedKeys["name"] ||
            normalizedKeys["studentname"] ||
            normalizedKeys["fullname"] ||
            "";
          const class_name =
            normalizedKeys["class"] ||
            normalizedKeys["classname"] ||
            normalizedKeys["department"] ||
            "";
          return { admission_number, name, class_name };
        })
        .filter((r) => r.admission_number && r.name && r.class_name);

      if (mapped.length === 0) {
        setError(
          "No valid rows found. Ensure columns are named: Admission Number, Name, Class."
        );
        setUploading(false);
        return;
      }

      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ students: mapped }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Bulk upload failed.");
      } else {
        setFeedback(
          `Imported ${data.inserted} new students and updated ${data.updated} existing records with auto-generated passwords.`
        );
        onRefresh();
      }
    } catch {
      setError("Could not parse CSV/Excel file.");
    } finally {
      setUploading(false);
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admNo.trim() || !studentName.trim() || !studentClass.trim()) return;
    setUploading(true);
    setFeedback("");
    setError("");
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          students: [
            {
              admission_number: admNo.trim(),
              name: studentName.trim(),
              class_name: studentClass.trim(),
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add student.");
      } else {
        setAdmNo("");
        setStudentName("");
        setStudentClass("");
        setFeedback("Student added with auto-generated login password.");
        onRefresh();
      }
    } catch {
      setError("Network error.");
    } finally {
      setUploading(false);
    }
  };

  const downloadTemplateCsv = () => {
    const csv =
      "Admission Number,Name,Class\nADM2026001,Aarav Sharma,BCA-A\nADM2026002,Diya Nair,BCA-A\nADM2026003,Rohan Verma,BSc-CS\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "student-upload-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyPassword = (id: string, pwd: string) => {
    navigator.clipboard.writeText(pwd);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const compressBlobToJpegDataUrl = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement("canvas");
        const targetW = 180;
        const targetH = 216;
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (targetW - drawW) / 2;
        const dy = (targetH - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Invalid image"));
      };
      img.src = url;
    });
  };

  const handleZipPhotos = async (file?: File) => {
    if (!file) return;
    setUploadingPhotos(true);
    setPhotoProgress("Reading ZIP archive...");
    setFeedback("");
    setError("");
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter(
        (entry) =>
          !entry.dir &&
          /\.(jpe?g|png|webp)$/i.test(entry.name) &&
          !entry.name.startsWith("__MACOSX")
      );

      if (entries.length === 0) {
        setError(
          "No image files (.jpg, .png, .webp) found inside the ZIP file."
        );
        setUploadingPhotos(false);
        setPhotoProgress("");
        return;
      }

      const prepared: { admission_number: string; photo_url: string }[] = [];
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const baseName = entry.name.split("/").pop() || entry.name;
        const admNo = cleanEnglishText(baseName.replace(/\.[^.]+$/, ""));
        if (!admNo) continue;

        setPhotoProgress(`Processing photo ${i + 1} of ${entries.length}...`);
        try {
          const blob = await entry.async("blob");
          const dataUrl = await compressBlobToJpegDataUrl(blob);
          prepared.push({ admission_number: admNo, photo_url: dataUrl });
        } catch {
          // Skip unreadable image file
        }
      }

      // Upload in batches of 25
      let totalMatched = 0;
      let totalUnmatched = 0;
      const batchSize = 25;
      for (let i = 0; i < prepared.length; i += batchSize) {
        const batch = prepared.slice(i, i + batchSize);
        setPhotoProgress(
          `Uploading ${Math.min(i + batchSize, prepared.length)} / ${prepared.length} photos...`
        );
        const res = await fetch("/api/admin/students", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photos: batch }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to upload photo batch.");
        }
        totalMatched += data.matched || 0;
        totalUnmatched += data.unmatched || 0;
      }

      setFeedback(
        `Photo ZIP processed: ${totalMatched} student photos matched & saved${
          totalUnmatched > 0 ? ` (${totalUnmatched} unmatched filenames)` : ""
        }.`
      );
      onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not extract or upload ZIP photos."
      );
    } finally {
      setUploadingPhotos(false);
      setPhotoProgress("");
    }
  };

  const handleRegeneratePasswords = async () => {
    setRegeneratingPwds(true);
    setFeedback("");
    setError("");
    try {
      const res = await fetch("/api/admin/students", { method: "PUT" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to regenerate passwords.");
      } else {
        setFeedback(
          `Generated new 4-character login passwords for all ${data.updated} students.`
        );
        onRefresh();
      }
    } catch {
      setError("Network error while regenerating passwords.");
    } finally {
      setRegeneratingPwds(false);
    }
  };

  const handleResetToNotVoted = async (student: Student) => {
    setResettingId(student.id);
    setFeedback("");
    setError("");
    try {
      const res = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to reset student status.");
      } else {
        setFeedback(
          `${student.name} (${student.admission_number}) has been reset to Not Voted.`
        );
        onRefresh();
      }
    } catch {
      setError("Network error while resetting student status.");
    } finally {
      setResettingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Upload & PDF Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bulk Upload Card */}
        <div className="lg:col-span-7 bento-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-bold text-[#1A1A1A]">
                Bulk Student Upload (CSV / Excel)
              </h2>
              <button
                type="button"
                onClick={downloadTemplateCsv}
                className="text-xs font-semibold text-[#F44E2E] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Sample CSV
              </button>
            </div>
            <p className="text-xs text-[#6B7280] mb-4">
              Upload a <code className="font-mono">.csv</code> or{" "}
              <code className="font-mono">.xlsx</code> file with columns:{" "}
              <strong>Admission Number</strong>, <strong>Name</strong>,{" "}
              <strong>Class</strong>. Unique passwords are generated
              automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="px-5 py-3 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#2E2E2E] transition cursor-pointer">
              <FileSpreadsheet className="w-4 h-4 text-[#FF724C]" />
              {uploading ? "Uploading..." : "Upload CSV / Excel"}
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  handleBulkFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>

            <label className="px-5 py-3 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#1A1A1A] text-xs font-semibold flex items-center gap-2 transition cursor-pointer">
              <ImagePlus className="w-4 h-4 text-[#F44E2E]" />
              {uploadingPhotos
                ? photoProgress || "Uploading Photos..."
                : "Upload Photos (.zip)"}
              <input
                type="file"
                accept=".zip"
                className="hidden"
                disabled={uploadingPhotos}
                onChange={(e) => {
                  handleZipPhotos(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>

            {students.length > 0 && (
              <button
                type="button"
                disabled={regeneratingPwds}
                onClick={handleRegeneratePasswords}
                className="px-5 py-3 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#1A1A1A] text-xs font-semibold flex items-center gap-2 transition disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#F44E2E]" />
                {regeneratingPwds
                  ? "Updating..."
                  : "Switch All to 4-Char Passwords"}
              </button>
            )}
          </div>

          {/* Quick Single Add */}
          <form
            onSubmit={handleAddSingle}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 mt-5 pt-5 border-t border-[#ECEEF2]"
          >
            <input
              type="text"
              value={admNo}
              onChange={(e) => setAdmNo(e.target.value)}
              placeholder="Admission No."
              className="px-3.5 py-2.5 rounded-xl bg-[#F5F6F8] border border-[#ECEEF2] text-xs font-medium focus:outline-none focus:border-[#FF724C]"
            />
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Student Name"
              className="px-3.5 py-2.5 rounded-xl bg-[#F5F6F8] border border-[#ECEEF2] text-xs font-medium focus:outline-none focus:border-[#FF724C]"
            />
            <input
              type="text"
              value={studentClass}
              onChange={(e) => setStudentClass(e.target.value)}
              placeholder="Class (e.g. BCA-A)"
              className="px-3.5 py-2.5 rounded-xl bg-[#F5F6F8] border border-[#ECEEF2] text-xs font-medium focus:outline-none focus:border-[#FF724C]"
            />
            <button
              type="submit"
              disabled={uploading}
              className="px-4 py-2.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-xs font-semibold text-[#1A1A1A] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Student
            </button>
          </form>
        </div>

        {/* Voter List & Voter ID PDF Generator Card */}
        <div className="lg:col-span-5 bento-card p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1A1A1A] mb-1">
              Voter List &amp; Voter ID PDFs
            </h2>
            <p className="text-xs text-[#6B7280] mb-4">
              Download A4 Voter Lists (with Signature column) or printable Voter
              ID Cards (10 cards per A4 page with Photo, Admission No. &amp;
              Password).
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={students.length === 0}
                onClick={() =>
                  generateVoterListPdf(students, "All Students", branding)
                }
                className="py-2.5 px-4 rounded-full coral-gradient text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Voter List ({students.length})
              </button>

              <button
                type="button"
                disabled={students.length === 0}
                onClick={() =>
                  generateVoterIdCardsPdf(students, "All Students", branding)
                }
                className="py-2.5 px-4 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#2E2E2E] transition disabled:opacity-50 cursor-pointer"
              >
                <IdCard className="w-3.5 h-3.5 text-[#FF724C]" />
                Voter IDs (10/A4)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="flex-1 min-w-[140px] px-4 py-2.5 rounded-full bg-[#F5F6F8] border border-[#ECEEF2] text-xs font-semibold text-[#1A1A1A] focus:outline-none"
              >
                <option value="ALL">Select Class...</option>
                {classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={selectedClass === "ALL" || filtered.length === 0}
                onClick={() =>
                  generateVoterListPdf(
                    filtered,
                    `Class ${selectedClass}`,
                    branding
                  )
                }
                className="px-3.5 py-2.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#1A1A1A] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                List PDF
              </button>
              <button
                type="button"
                disabled={selectedClass === "ALL" || filtered.length === 0}
                onClick={() =>
                  generateVoterIdCardsPdf(
                    filtered,
                    `Class ${selectedClass}`,
                    branding
                  )
                }
                className="px-3.5 py-2.5 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <IdCard className="w-3.5 h-3.5 text-[#FF724C]" />
                IDs PDF
              </button>
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Individual Student Check Data Table */}
      <div className="bento-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base font-bold text-[#1A1A1A]">
              Student Voter Directory ({filtered.length})
            </h3>
            <p className="text-xs text-[#6B7280]">
              Search or filter by class to inspect individual passwords &amp;
              voting status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Admission No. or Name..."
                className="w-full pl-9 pr-4 py-2 rounded-full bg-[#F5F6F8] border border-[#ECEEF2] text-xs font-medium text-[#1A1A1A] focus:outline-none focus:border-[#FF724C]"
              />
            </div>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-4 py-2 rounded-full bg-[#F2F3F5] text-xs font-semibold text-[#1A1A1A] focus:outline-none"
            >
              <option value="ALL">All Classes</option>
              {classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#ECEEF2] text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                <th className="py-3 px-3">Admission No.</th>
                <th className="py-3 px-3">Name</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">Login Password</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F3F5] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-[#9CA3AF] font-medium"
                  >
                    No students found. Upload a CSV/Excel file above to get
                    started.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-[#F9FAFB] transition-colors"
                  >
                    <td className="py-3.5 px-3 font-mono font-semibold text-[#1A1A1A]">
                      {s.admission_number}
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-[#1A1A1A]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-[#F2F3F5] overflow-hidden flex items-center justify-center shrink-0">
                          {s.photo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={s.photo_url}
                              alt={s.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-3.5 h-3.5 text-[#9CA3AF]" />
                          )}
                        </div>
                        <span>{s.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-[#6B7280] font-medium">
                      {s.class_name}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F5F6F8] border border-[#ECEEF2] font-mono font-bold text-[#1A1A1A]">
                        {s.login_password}
                        <button
                          type="button"
                          onClick={() => copyPassword(s.id, s.login_password)}
                          className="text-[#6B7280] hover:text-[#1A1A1A] cursor-pointer"
                          title="Copy password"
                        >
                          {copiedId === s.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      {s.has_voted ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Voted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-600 font-semibold text-[11px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                          Not Voted
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      {s.has_voted ? (
                        <button
                          type="button"
                          disabled={resettingId === s.id}
                          onClick={() => handleResetToNotVoted(s)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F2F3F5] hover:bg-[#1A1A1A] hover:text-white text-[#1A1A1A] text-[11px] font-semibold transition disabled:opacity-50 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {resettingId === s.id
                            ? "Resetting..."
                            : "Set Not Voted"}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#9CA3AF]">—</span>
                      )}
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
