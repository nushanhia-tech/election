"use client";

import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const handledRef = useRef(false);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) return;
    handledRef.current = false;
    let active = true;

    const startCamera = async () => {
      setCamError("");
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCamError(
          "Live camera is not supported here. Use 'Scan from Photo' below."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        let lastScan = 0;
        const tick = (now: number) => {
          if (!active || handledRef.current) return;

          if (
            now - lastScan > 150 &&
            video.readyState === video.HAVE_ENOUGH_DATA &&
            video.videoWidth > 0
          ) {
            lastScan = now;
            const canvas = canvasRef.current;
            if (canvas) {
              const w = Math.min(480, video.videoWidth);
              const h = Math.round((video.videoHeight / video.videoWidth) * w);
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d", {
                willReadFrequently: true,
              });
              if (ctx) {
                ctx.drawImage(video, 0, 0, w, h);
                const imgData = ctx.getImageData(0, 0, w, h);
                const code = jsQR(imgData.data, w, h, {
                  inversionAttempts: "dontInvert",
                });
                if (code?.data) {
                  const parsed = parseVoterQrPayload(code.data);
                  if (parsed) {
                    handledRef.current = true;
                    stopCamera();
                    onScanned(parsed.admissionNumber, parsed.loginPassword);
                    return;
                  }
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        setCamError(
          "Could not access camera. Allow camera permission or use 'Scan from Photo' below."
        );
      }
    };

    startCamera();

    return () => {
      active = false;
      stopCamera();
    };
  }, [open, onScanned]);

  const handleScanFile = (file?: File) => {
    if (!file) return;
    setCamError("");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setCamError("Could not read image.");
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const code = jsQR(imgData.data, w, h, {
        inversionAttempts: "attemptBoth",
      });
      if (code?.data) {
        const parsed = parseVoterQrPayload(code.data);
        if (parsed) {
          stopCamera();
          onScanned(parsed.admissionNumber, parsed.loginPassword);
        } else {
          setCamError("QR code found, but it is not a valid NUSHA Voter ID.");
        }
      } else {
        setCamError("Could not detect a QR code in that image. Try again.");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setCamError("Could not load that image file.");
    };
    img.src = url;
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1A1A1A]/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bento-card p-6 relative">
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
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

        <div className="rounded-2xl overflow-hidden bg-[#1A1A1A] border border-[#ECEEF2] aspect-[4/3] flex items-center justify-center relative">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />
          {/* Aiming guide */}
          {!camError && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-44 h-44 rounded-2xl border-2 border-[#FF724C] shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]" />
            </div>
          )}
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
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="flex-1 py-2.5 px-4 rounded-full bg-[#F2F3F5] text-xs font-semibold text-[#1A1A1A] hover:bg-[#E5E7EB] transition cursor-pointer"
          >
            Manual Login
          </button>
        </div>
      </div>
    </div>
  );
}
