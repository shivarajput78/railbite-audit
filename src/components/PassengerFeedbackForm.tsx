"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  Send,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  FeedbackRatings,
  HYGIENE_FLAG_LABELS,
  HygieneFlag,
  VerifiedQRInfo,
} from "@/types/audit";

interface UploadedPhoto {
  filename: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  dataUrl: string;
}

async function compressImageFile(file: File): Promise<UploadedPhoto> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1080;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({
          filename: file.name,
          mimeType: "image/jpeg",
          sizeBytes: approxBytes,
          dataUrl,
        });
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(file);
  });
}

export function PassengerFeedbackForm({ info }: { info: VerifiedQRInfo }) {
  const [passengerName, setPassengerName] = useState("");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [pnr, setPnr] = useState("");
  const [coach, setCoach] = useState("");
  const [seat, setSeat] = useState("");
  const [ratings, setRatings] = useState<FeedbackRatings>({
    hygiene: 3,
    packagingSeal: 3,
    tasteQuality: 3,
    temperature: 3,
  });
  const [selectedFlags, setSelectedFlags] = useState<HygieneFlag[]>(
    info.isExpired ? ["missing_expiry"] : []
  );
  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraFileInputRef = useRef<HTMLInputElement | null>(null);

  function stopPhotoCamera() {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
    setCameraOpen(false);
    setCameraStarting(false);
  }

  useEffect(() => {
    if (!cameraOpen || !cameraStreamRef.current || !cameraVideoRef.current) return;
    const video = cameraVideoRef.current;
    video.srcObject = cameraStreamRef.current;
    void video.play().catch(() => setError("Camera preview failed. Please retry or upload a photo."));
  }, [cameraOpen]);

  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function openPhotoCamera() {
    setError(null);
    if (photos.length >= 3 || processingPhoto) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      cameraFileInputRef.current?.click();
      return;
    }
    setCameraStarting(true);
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1200 } },
        });
      } catch (firstError) {
        const name = firstError instanceof DOMException ? firstError.name : "";
        if (!["OverconstrainedError", "NotFoundError", "ConstraintNotSatisfiedError"].includes(name)) throw firstError;
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      }
      cameraStreamRef.current = stream;
      setCameraOpen(true);
      setCameraStarting(false);
    } catch (cause) {
      const name = cause instanceof DOMException ? cause.name : "";
      setCameraStarting(false);
      setError(
        name === "NotAllowedError" || name === "PermissionDeniedError"
          ? "Camera permission denied. Allow camera access in browser settings, or use Upload from Device."
          : name === "NotFoundError" || name === "DevicesNotFoundError"
            ? "No camera detected. Use Upload from Device instead."
            : name === "NotReadableError"
              ? "Camera is being used by another app. Close it and retry, or upload a photo."
              : "Could not open camera. Use Upload from Device instead."
      );
      cameraFileInputRef.current?.click();
    }
  }

  function captureFoodPhoto() {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError("Camera is not ready yet. Wait for the preview, then capture.");
      return;
    }
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1920 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) {
      setError("Unable to capture image on this device.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCapturedPreview(canvas.toDataURL("image/jpeg", 0.9));
    stopPhotoCamera();
  }

  async function saveCapturedPhoto() {
    if (!capturedPreview || photos.length >= 3) return;
    setProcessingPhoto(true);
    setError(null);
    try {
      const response = await fetch(capturedPreview);
      const blob = await response.blob();
      const file = new File([blob], "food-evidence-" + Date.now() + ".jpg", { type: "image/jpeg" });
      const compressed = await compressImageFile(file);
      setPhotos((prev) => [...prev, compressed].slice(0, 3));
      setCapturedPreview(null);
    } catch {
      setError("Could not process captured photo. Please retake or upload an image.");
    } finally {
      setProcessingPhoto(false);
    }
  }

  function retakePhoto() {
    setCapturedPreview(null);
    void openPhotoCamera();
  }
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    ticketNumber: string;
    hygieneScore: number;
    severity: string;
  } | null>(null);

  function toggleFlag(flag: HygieneFlag) {
    setSelectedFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setError(null);
    setProcessingPhoto(true);
    try {
      const remaining = 3 - photos.length;
      const toProcess = files.slice(0, remaining);
      const compressed = await Promise.all(toProcess.map(compressImageFile));
      setPhotos((prev) => [...prev, ...compressed].slice(0, 3));
    } catch {
      setError("Failed to process selected food photo. Try JPEG or PNG.");
    } finally {
      setProcessingPhoto(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrCode: info.qrCode,
          passengerName,
          passengerPhone,
          pnr: pnr || undefined,
          coach: coach || undefined,
          seat: seat || undefined,
          ratings,
          hygieneFlags: selectedFlags,
          comment,
          images: photos,
          scanSource: "DIRECT_LINK",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Submission failed. Please check your inputs.");
        return;
      }
      setSubmittedResult({
        ticketNumber: json.ticketNumber,
        hygieneScore: json.hygieneScore,
        severity: json.severity,
      });
    } catch {
      setError("Network error submitting your food quality audit.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedResult) {
    return (
      <div className="glass-panel rounded-2xl p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
            Audit Logged to PostgreSQL + MongoDB
          </p>
          <h2 className="mt-1 text-2xl font-bold text-white">
            Complaint &amp; Evidence Submitted
          </h2>
          <p className="mt-2 text-sm text-slate-300 max-w-lg mx-auto">
            Your food hygiene report has been routed to the{" "}
            <span className="font-semibold text-white">
              {info.train.zone} Zone
            </span>{" "}
            Railway Quality Inspection Desk.
          </p>
        </div>

        <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-950/80 p-5 grid grid-cols-3 gap-3 text-left">
          <div>
            <p className="text-[11px] text-slate-500 uppercase">Ticket ID</p>
            <p className="mt-1 font-mono-code text-sm font-bold text-sky-300">
              {submittedResult.ticketNumber}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 uppercase">Hygiene</p>
            <p className="mt-1 font-mono-code text-sm font-bold text-amber-300">
              {submittedResult.hygieneScore}/100
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 uppercase">Priority</p>
            <p className="mt-1 font-mono-code text-sm font-bold text-rose-300">
              {submittedResult.severity}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href={`/track?ticket=${encodeURIComponent(submittedResult.ticketNumber)}`}
            className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 transition"
          >
            Track Live Resolution
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition"
          >
            Scan Another Packet
          </Link>
        </div>
      </div>
    );
  }

  const ratingFields: { key: keyof FeedbackRatings; label: string }[] = [
    { key: "hygiene", label: "Cleanliness & Hygiene" },
    { key: "packagingSeal", label: "Tamper Seal Integrity" },
    { key: "tasteQuality", label: "Food Freshness & Taste" },
    { key: "temperature", label: "Serving Temperature" },
  ];

  return (
    <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 sm:p-8 space-y-7">
      <div>
        <h2 className="text-xl font-bold text-white">
          Submit Passenger Hygiene &amp; Quality Audit
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Attach photos of damaged seals, spoilage, or foreign particles.
          Evidence is hashed and stored securely for railway inspection teams.
        </p>
      </div>

      {/* Ratings Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {ratingFields.map((field) => (
          <div
            key={field.key}
            className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-sm font-semibold text-slate-200">
                {field.label}
              </span>
              <span className="font-mono-code text-xs font-bold text-amber-300">
                {ratings[field.key]}/5
              </span>
            </div>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((val) => {
                const active = ratings[field.key] >= val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() =>
                      setRatings((prev) => ({ ...prev, [field.key]: val }))
                    }
                    className={`flex-1 flex items-center justify-center rounded-lg border py-2 transition cursor-pointer ${
                      active
                        ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                        : "border-slate-800 bg-slate-900 text-slate-500 hover:text-slate-300"
                    }`}
                    aria-label={`Rate ${field.label} ${val} out of 5`}
                  >
                    <Star
                      className={`h-4 w-4 ${active ? "fill-amber-400" : ""}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Hygiene Flag Chips */}
      <div>
        <label className="block text-sm font-semibold text-slate-200 mb-2.5">
          Hygiene &amp; Packaging Issues Observed (select all that apply)
        </label>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(Object.keys(HYGIENE_FLAG_LABELS) as HygieneFlag[]).map((flag) => {
            const meta = HYGIENE_FLAG_LABELS[flag];
            const selected = selectedFlags.includes(flag);
            return (
              <button
                key={flag}
                type="button"
                onClick={() => toggleFlag(flag)}
                className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                  selected
                    ? "border-rose-500/50 bg-rose-500/15 text-rose-100"
                    : "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">{meta.label}</span>
                  {selected && (
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                  )}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {meta.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Food Evidence Photo Upload */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-semibold text-slate-200">
            Food &amp; Packaging Evidence Photos (Up to 3)
          </label>
          <span className="font-mono-code text-xs text-slate-400">
            {photos.length}/3 attached
          </span>
        </div>

        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-5 text-center">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={openPhotoCamera}
              disabled={photos.length >= 3 || processingPhoto || cameraStarting}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500/15 border border-sky-500/35 px-4 py-2.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-50 transition"
            >
              <Camera className="h-4 w-4" />
              {cameraStarting ? "Opening Camera..." : "Take Food Photo"}
            </button>
            <input
              ref={cameraFileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition cursor-pointer">
              <UploadCloud className="h-4 w-4 text-amber-400" />
              {processingPhoto ? "Compressing..." : "Upload from Device"}
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                disabled={photos.length >= 3 || processingPhoto}
                className="hidden"
              />
            </label>
          </div>
          {cameraOpen && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Capture food evidence photo">
              <div className="w-full max-w-2xl space-y-4 rounded-2xl border border-slate-700 bg-slate-950 p-4 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-white">Capture Food Evidence</h3>
                  <button type="button" onClick={stopPhotoCamera} className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800">Cancel</button>
                </div>
                <video ref={cameraVideoRef} muted playsInline autoPlay className="max-h-[65vh] w-full rounded-xl bg-black object-contain" />
                <p className="text-xs text-slate-400">Keep the food, seal, label, or packaging issue clearly in frame.</p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={captureFoodPhoto} className="rounded-xl bg-sky-500 px-6 py-3 text-sm font-bold text-slate-950">Capture Photo</button>
                  <button type="button" onClick={stopPhotoCamera} className="rounded-xl border border-slate-700 px-5 py-3 text-sm text-slate-200">Cancel</button>
                </div>
              </div>
            </div>
          )}
          {capturedPreview && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Review captured food photo">
              <div className="w-full max-w-2xl space-y-4 rounded-2xl border border-slate-700 bg-slate-950 p-4 sm:p-6">
                <h3 className="text-base font-bold text-white">Review Photo</h3>
                <img src={capturedPreview} alt="Captured food evidence preview" className="max-h-[65vh] w-full rounded-xl bg-black object-contain" />
                <div className="flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={saveCapturedPhoto} disabled={processingPhoto} className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 disabled:opacity-50">{processingPhoto ? "Saving..." : "Use This Photo"}</button>
                  <button type="button" onClick={retakePhoto} disabled={processingPhoto} className="rounded-xl border border-slate-700 px-5 py-3 text-sm text-slate-200 disabled:opacity-50">Retake</button>
                  <button type="button" onClick={() => setCapturedPreview(null)} disabled={processingPhoto} className="rounded-xl border border-rose-500/40 px-5 py-3 text-sm text-rose-300 disabled:opacity-50">Discard</button>
                </div>
              </div>
            </div>
          )}
          <p className="mt-2 text-[11px] text-slate-500">
            Images are automatically optimized and stored in MongoDB evidence
            vault.
          </p>

          {photos.length > 0 && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
              {photos.map((photo, idx) => (
                <div
                  key={`${photo.filename}-${idx}`}
                  className="relative overflow-hidden rounded-xl border border-slate-700 bg-slate-900"
                >
                  <img
                    src={photo.dataUrl}
                    alt={photo.filename}
                    className="h-32 w-full object-cover"
                  />
                  <div className="p-2 flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] text-slate-300">
                      {photo.filename}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                      aria-label="Remove photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Passenger & Journey Details */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Passenger Name *
          </label>
          <input
            type="text"
            required
            value={passengerName}
            onChange={(e) => setPassengerName(e.target.value)}
            placeholder="e.g., Aarav Sharma"
            className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Mobile Number * (masked in logs)
          </label>
          <input
            type="tel"
            required
            value={passengerPhone}
            onChange={(e) => setPassengerPhone(e.target.value)}
            placeholder="98XXXXXXXX"
            className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            PNR Number (optional)
          </label>
          <input
            type="text"
            value={pnr}
            onChange={(e) => setPnr(e.target.value)}
            placeholder="10-digit PNR"
            className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 font-mono-code text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Coach
          </label>
          <input
            type="text"
            value={coach}
            onChange={(e) => setCoach(e.target.value)}
            placeholder="e.g., A2 / B4"
            className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 font-mono-code text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Seat / Berth
          </label>
          <input
            type="text"
            value={seat}
            onChange={(e) => setSeat(e.target.value)}
            placeholder="e.g., 24"
            className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 font-mono-code text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
          Detailed Observation / Complaint Description *
        </label>
        <textarea
          required
          rows={3}
          minLength={5}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Describe packaging condition, smell, temperature, or any hygiene concern..."
          className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
        <p className="text-xs text-slate-400">
          Submitted against verified batch{" "}
          <span className="font-mono-code text-sky-300">
            {info.batch.batchCode}
          </span>
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 hover:opacity-95 disabled:opacity-60 transition cursor-pointer shadow-lg shadow-sky-500/20"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting Audit...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Submit Food Quality Report
            </>
          )}
        </button>
      </div>
    </form>
  );
}
