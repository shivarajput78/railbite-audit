"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  QrCode,
  Search,
  ShieldAlert,
  Sparkles,
  StopCircle,
  Upload,
} from "lucide-react";
import { VerifiedQRInfo } from "@/types/audit";

interface SampleBatch extends VerifiedQRInfo {
  scanUrl: string;
  qrDataUrl: string;
}

export function QrScannerPanel() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [manualCode, setManualCode] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [samples, setSamples] = useState<SampleBatch[]>([]);
  const [loadingSamples, setLoadingSamples] = useState(true);

  useEffect(() => {
    fetch("/api/qr/samples")
      .then((r) => r.json())
      .then((data) => {
        setSamples(data.batches ?? []);
      })
      .catch(() => {})
      .finally(() => setLoadingSamples(false));

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  function stopCamera() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  async function verifyAndNavigate(rawValue: string) {
    setScanError(null);
    setVerifying(true);
    try {
      const res = await fetch(
        `/api/qr/verify?code=${encodeURIComponent(rawValue)}&track=1`
      );
      const json = await res.json();
      if (!res.ok || !json.data) {
        setScanError(
          json.error ||
            "Unrecognized QR code. Ensure you scanned an authorized RailBite food packet."
        );
        return;
      }
      stopCamera();
      router.push(`/scan/${encodeURIComponent(json.data.qrCode)}`);
    } catch {
      setScanError("Network error while verifying QR packaging token.");
    } finally {
      setVerifying(false);
    }
  }

  async function startCamera() {
    setScanError(null);
    if (!window.isSecureContext) {
      setScanError("Camera requires HTTPS (or localhost). Open this page over a secure connection, or upload a QR image.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError("This browser does not support camera access. Upload a QR image or enter the packet code manually.");
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
      } catch (firstError) {
        const errorName = firstError instanceof DOMException ? firstError.name : "";
        if (!["OverconstrainedError", "NotFoundError", "ConstraintNotSatisfiedError"].includes(errorName)) throw firstError;
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      }
      streamRef.current = stream;
      setCameraActive(true);
    } catch (cause) {
      const name = cause instanceof DOMException ? cause.name : "";
      setScanError(
        name === "NotAllowedError" || name === "PermissionDeniedError"
          ? "Camera permission was denied. Allow camera access in your browser/site settings, then try again."
          : name === "NotFoundError" || name === "DevicesNotFoundError"
            ? "No camera was found on this device. Upload a QR image or enter the packet code manually."
            : name === "NotReadableError" || name === "TrackStartError"
              ? "The camera is busy or unavailable. Close other camera apps/tabs and try again."
              : "Unable to start the camera. Check browser permissions and device availability, or upload a QR image."
      );
      stopCamera();
    }
  }

  useEffect(() => {
    if (!cameraActive || verifying) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const stream = streamRef.current;
    if (!video || !canvas || !stream) return;
    let cancelled = false;
    video.srcObject = stream;
    void video.play().then(() => {
      const scanFrame = () => {
        if (cancelled || !streamRef.current) return;
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (context) {
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(pixels.data, canvas.width, canvas.height);
            if (decoded?.data) {
              if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
              rafRef.current = null;
              void verifyAndNavigate(decoded.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      if (!cancelled) rafRef.current = requestAnimationFrame(scanFrame);
    }).catch(() => {
      if (!cancelled) {
        setScanError("Camera preview could not start. Check camera permission and try again.");
        stopCamera();
      }
    });
    return () => {
      cancelled = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [cameraActive, verifying]);

  async function handleQrImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setScanError("Failed to read image buffer.");
        return;
      }
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(data.data, canvas.width, canvas.height);
      if (!decoded?.data) {
        setScanError(
          "No readable QR code found in the uploaded image. Try a clearer photo or enter the batch code manually."
        );
        return;
      }
      void verifyAndNavigate(decoded.data);
    };
    img.onerror = () => setScanError("Unsupported or corrupted image file.");
    img.src = URL.createObjectURL(file);
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCode.trim()) return;
    void verifyAndNavigate(manualCode);
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Scanner Console */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300 mb-2">
                <QrCode className="h-3.5 w-3.5" />
                Live Packaging Verification
              </div>
              <h2 className="text-xl font-bold text-white">
                Scan Meal Packaging QR Code
              </h2>
            </div>
            {cameraActive && (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 transition"
              >
                <StopCircle className="h-4 w-4" />
                Stop Camera
              </button>
            )}
          </div>

          {/* Camera / Upload Viewport */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-[#050810] min-h-[240px] flex flex-col items-center justify-center p-6 text-center">
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="h-64 w-full rounded-xl object-cover"
                />
                <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-sky-400/50">
                  <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-sky-400 to-transparent animate-scan-beam" />
                </div>
              </>
            ) : (
              <div className="space-y-4 max-w-md">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
                  <Camera className="h-8 w-8" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-200">
                    Verify IRCTC / Authorized Kitchen QR Seal
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Use your device camera, upload a photo of the QR label, or
                    type the packet code printed beneath the QR matrix.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition shadow-lg shadow-sky-500/20 cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    Launch Camera
                  </button>
                  <label className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition cursor-pointer">
                    <Upload className="h-4 w-4 text-amber-400" />
                    Decode QR Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleQrImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {/* Manual Lookup */}
          <form onSubmit={handleManualSubmit} className="mt-5 flex gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Enter QR Packet ID (e.g., RB-2026-MMCT-002)"
                className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-3 pl-10 pr-4 font-mono-code text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
            <button
              type="submit"
              disabled={verifying || !manualCode.trim()}
              className="rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition cursor-pointer"
            >
              {verifying ? "Checking..." : "Verify"}
            </button>
          </form>

          {scanError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{scanError}</span>
            </div>
          )}
        </div>

        {/* How It Works / Dual DB Telemetry */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              End-to-End Audit Pipeline
            </div>
            <h3 className="text-lg font-bold text-white">
              From Packet Scan to Enforcement
            </h3>
            <div className="mt-5 space-y-4">
              {[
                {
                  step: "01",
                  title: "Cryptographic Batch Lookup (PostgreSQL)",
                  desc: "Validates vendor FSSAI license, base kitchen bay, train number, and meal shelf-life expiry window.",
                  color: "text-sky-400 border-sky-500/30 bg-sky-500/10",
                },
                {
                  step: "02",
                  title: "Food Photo & Hygiene Evidence (MongoDB)",
                  desc: "Passengers capture packaging seals, spoilage, or foreign particles with instant hygiene scoring.",
                  color: "text-amber-400 border-amber-500/30 bg-amber-500/10",
                },
                {
                  step: "03",
                  title: "Centralized Inspector Triage & Penalties",
                  desc: "Critical bio-hazards auto-escalate to Regional Food Safety Officers for pantry quarantine and vendor action.",
                  color: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="flex gap-3.5 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5"
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono-code text-xs font-bold ${item.color}`}
                  >
                    {item.step}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-100">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-400 flex items-center justify-between">
            <span>Already filed a complaint?</span>
            <button
              type="button"
              onClick={() => router.push("/track")}
              className="font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
            >
              Track Ticket Status →
            </button>
          </div>
        </div>
      </div>

      {/* Live Demo QR Packets */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-lg font-bold text-white">
              Authorized Meal Packaging QR Registry (Test Live)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any packet to simulate a passenger QR scan, or download its QR
              PNG to test the image decoder above.
            </p>
          </div>
        </div>

        {loadingSamples ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-40 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {samples.slice(0, 6).map((item) => (
              <div
                key={item.batch.id}
                className="group rounded-xl border border-slate-800/90 bg-slate-900/60 p-4 hover:border-sky-500/40 transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={item.qrDataUrl}
                    alt={`QR for ${item.qrCode}`}
                    className="h-20 w-20 rounded-lg border border-slate-700 bg-white p-1 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono-code text-xs font-bold text-sky-300">
                        {item.qrCode}
                      </span>
                      {item.isExpired ? (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 border border-rose-500/30">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          EXPIRED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          FRESH
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-100 line-clamp-2">
                      {item.batch.mealName}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400 truncate">
                      {item.train.trainNumber} • {item.vendor.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <a
                    href={item.qrDataUrl}
                    download={`${item.qrCode}.png`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    QR PNG
                  </a>
                  <button
                    type="button"
                    onClick={() => void verifyAndNavigate(item.qrCode)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-500/30 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition cursor-pointer"
                  >
                    Simulate Scan →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
