"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, X, FileImage } from "lucide-react";

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  onClose: () => void;
  onFallbackToLabel: () => void;
}

/**
 * Decodes a barcode from an uploaded photo purely in the browser (₹0 API cost).
 * Returns null if no readable barcode is detected.
 */
export async function decodeBarcodeFromFile(file: File): Promise<string | null> {
  const tempId = `qr-file-decoder-${Date.now()}`;
  const container = document.createElement("div");
  container.id = tempId;
  container.style.display = "none";
  document.body.appendChild(container);
  try {
    const decoder = new Html5Qrcode(tempId);
    const decoded = await decoder.scanFile(file, false);
    const digits = decoded.replace(/\D/g, "");
    try {
      decoder.clear();
    } catch {
      // Ignore cleanup errors
    }
    return digits.length >= 8 && digits.length <= 14 ? digits : null;
  } catch {
    return null;
  } finally {
    container.remove();
  }
}

export function BarcodeScanner({
  onScan,
  onClose,
  onFallbackToLabel,
}: BarcodeScannerProps) {
  const rawId = useId();
  const readerId = `barcode-reader-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [status, setStatus] = useState("Starting rear camera…");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let started = false;
    const html5QrCode = new Html5Qrcode(readerId);
    scannerRef.current = html5QrCode;

    const start = async () => {
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (cancelled) return;
        if (!cameras || cameras.length === 0) {
          setErrorMsg("No camera detected. Try uploading a photo or typing the barcode.");
          return;
        }

        await html5QrCode.start(
          { facingMode: "environment" },
          {
            fps: 8,
            qrbox: { width: 240, height: 180 },
            videoConstraints: {
              facingMode: "environment",
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          (decodedText) => {
            const digits = decodedText.replace(/\D/g, "");
            if (digits.length < 8) return;
            if (typeof navigator !== "undefined" && navigator.vibrate) {
              navigator.vibrate(120);
            }
            setStatus("Got it! Reading snack…");
            cancelled = true;
            if (started) {
              html5QrCode
                .stop()
                .then(() => html5QrCode.clear())
                .catch(() => {});
            }
            onScan(digits);
          },
          () => {}
        );
        started = true;
        if (cancelled) {
          await html5QrCode.stop().catch(() => {});
          html5QrCode.clear();
          return;
        }
        setStatus("Point camera at the barcode lines");
      } catch {
        if (!cancelled) {
          setErrorMsg(
            "Camera access was blocked or unavailable. Allow camera permission or snap a label photo instead."
          );
        }
      }
    };

    start();

    return () => {
      cancelled = true;
      if (started && scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
      }
    };
  }, [readerId, onScan]);

  return (
    <div className="tactile-card p-4 bg-white animate-pop-in">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-[#047857]" aria-hidden="true" />
          <p className="font-display font-bold text-ink text-base" aria-live="polite">
            {errorMsg ? "Camera paused" : status}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close barcode camera"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border-2 border-ink bg-canvas hover:bg-[#f5f2e8] cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {errorMsg ? (
        <div className="rounded-2xl border-2 border-[#dc2626] bg-[#fef2f2] p-4 text-sm font-bold text-[#7f1d1d]">
          {errorMsg}
        </div>
      ) : (
        <div className="relative rounded-2xl overflow-hidden border-[3px] border-ink bg-[#18181b] min-h-[260px]">
          <div id={readerId} className="w-full" />
        </div>
      )}

      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={() => {
            onClose();
            onFallbackToLabel();
          }}
          className="btn-tactile btn-mango w-full text-sm"
        >
          <FileImage className="w-4 h-4" aria-hidden="true" />
          Barcode blurry? Snap the label instead
        </button>
      </div>
    </div>
  );
}
