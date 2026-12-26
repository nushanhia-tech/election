"use client";

import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { X, Camera, QrCode } from "lucide-react";

interface VoterScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScanned: (admissionNumber: string, loginPassword: string) => void;
}

function parseVoterQrPayload(
  raw: string
): { admissionNumber: string; loginPassword: string } | null {
  const trimmed = raw.trim();

  // Format 1: Full URL with ?a=<adm>&p=<pwd>
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/?")) {
    try {
      const url = new URL(
        trimmed.startsWith("/?") ? `https://dummy.local${trimmed}` : trimmed
      );
      const a = url.searchParams.get("a")?.trim() || "";
      const p = url.searchParams.get("p")?.trim() || "";
      if (a && p) return { admissionNumber: a, loginPassword: p };
    } catch {
      // ignore invalid URL
    }
  }

  // Format 2: NV:<admission_number>:<login_password>
  if (trimmed.startsWith("NV:")) {
    const parts = trimmed.split(":");
    if (parts.length >= 3) {
      const a = parts[1].trim();
      const p = parts[2].trim();
      if (a && p) return { admissionNumber: a, loginPassword: p };
    }
  }

  return null;
}

export default function VoterScannerModal({
  open,
  onClose,
  onScanned,
}: VoterScannerModalProps) {
  const [camError, setCamError] = useState("");
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    handledRef.current = false;

    const elementId = "nusha-voter-qr-reader";

    const startScanner = async () => {
      setCamError("");
      try {
        const html5QrCode = new Html5Qrcode(elementId);
        scannerRef.current = html5QrCode;

        await html5QrCode.start(
          { facingMode: "environment" },
          {
            fps: 12,
            qrbox: { width: 220, height: 220 },
          },
          (decodedText) => {
            if (handledRef.current) return;
            const parsed = parseVoterQrPayload(decodedText);
            if (parsed) {
              handledRef.current = true;
              html5QrCode
                .stop()
                .catch(() => {})
                .finally(() => {
                  onScanned(parsed.admissionNumber, parsed.loginPassword);
                });
            }
          },
          () => {
            // Ignore frame-by-frame scan misses
          }
        );
      } catch {
        setCamError(
          "Could not access camera. Please allow camera permission (HTTPS required) or use manual login."
        );
      }
    };

    const timer = setTimeout(startScanner, 150);

    return () => {
      clearTimeout(timer);
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [open, onScanned]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1A1A1A]/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bento-card p-6 relative">
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-[#F2F3F5] flex items-center justify-center text-[#6B7280] hover:text-[#1A1A1A] absolute right-4 top-4 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl coral-gradient text-white flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#1A1A1A]">
              Scan NUSHA Voter ID
            </h3>
            <p className="text-xs text-[#6B7280]">
              Point your camera at the barcode/QR on your Voter ID card
            </p>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden bg-[#1A1A1A] border border-[#ECEEF2] min-h-[260px] flex items-center justify-center relative">
          <div id="nusha-voter-qr-reader" className="w-full" />
          {camError && (
            <div className="absolute inset-0 bg-[#1A1A1A]/90 p-6 flex flex-col items-center justify-center text-center text-white">
              <Camera className="w-8 h-8 text-[#FF724C] mb-2" />
              <p className="text-xs font-medium text-white/85">{camError}</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full py-2.5 rounded-full bg-[#F2F3F5] text-xs font-semibold text-[#1A1A1A] hover:bg-[#E5E7EB] transition cursor-pointer"
        >
          Cancel &amp; Use Manual Login
        </button>
      </div>
    </div>
  );
}
