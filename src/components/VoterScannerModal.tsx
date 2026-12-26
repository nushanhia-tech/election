"use client";

import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { X, Camera, QrCode, ImagePlus } from "lucide-react";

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
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/?")
  ) {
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

        const onSuccess = (decodedText: string) => {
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
        };

        // Pick back camera if available, otherwise fall back to any available camera
        let cameraConfig: string | { facingMode: string } = {
          facingMode: "environment",
        };
        try {
          const devices = await Html5Qrcode.getCameras();
          if (devices && devices.length > 0) {
            const backCam = devices.find((d) =>
              /back|rear|environment/i.test(d.label)
            );
            cameraConfig = backCam ? backCam.id : devices[0].id;
          }
        } catch {
          // Fall back to facingMode: environment
        }

        await html5QrCode.start(
          cameraConfig,
          {
            fps: 12,
            qrbox: { width: 220, height: 220 },
          },
          onSuccess,
          () => {
            // Ignore frame-by-frame scan misses
          }
        );
      } catch {
        setCamError(
          "Could not start live camera. Allow camera permission or use 'Scan from Photo' below."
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

  const handleScanFile = async (file?: File) => {
    if (!file) return;
    setCamError("");
    try {
      const qr = new Html5Qrcode("nusha-voter-qr-file-tmp");
      const decodedText = await qr.scanFile(file, false);
      qr.clear();
      const parsed = parseVoterQrPayload(decodedText);
      if (parsed) {
        onScanned(parsed.admissionNumber, parsed.loginPassword);
      } else {
        setCamError("QR code found, but it is not a valid NUSHA Voter ID.");
      }
    } catch {
      setCamError("Could not detect a QR code in that image. Try again.");
    }
  };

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
              Point your camera at the QR code on your Voter ID card
            </p>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden bg-[#1A1A1A] border border-[#ECEEF2] min-h-[260px] flex items-center justify-center relative">
          <div id="nusha-voter-qr-reader" className="w-full" />
          <div id="nusha-voter-qr-file-tmp" className="hidden" />
          {camError && (
            <div className="absolute inset-0 bg-[#1A1A1A]/90 p-6 flex flex-col items-center justify-center text-center text-white">
              <Camera className="w-8 h-8 text-[#FF724C] mb-2" />
              <p className="text-xs font-medium text-white/85">{camError}</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 mt-4">
          <label className="flex-1 py-2.5 px-4 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#2E2E2E] transition cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5 text-[#FF724C]" />
            Scan from Photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handleScanFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>

          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-full bg-[#F2F3F5] text-xs font-semibold text-[#1A1A1A] hover:bg-[#E5E7EB] transition cursor-pointer"
          >
            Manual Login
          </button>
        </div>
      </div>
    </div>
  );
}
