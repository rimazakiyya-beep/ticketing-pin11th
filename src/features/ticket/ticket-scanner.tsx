"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, LoaderCircle, ScanLine } from "lucide-react";

export type CameraState = "starting" | "live" | "validating" | "blocked" | "stopped";

type ScannerProps = {
  onScan: (code: string) => Promise<void> | void;
  resumeDelayMs?: number;
};

const MAX_CODE_LENGTH = 128;

export function TicketScanner({ onScan, resumeDelayMs = 2000 }: ScannerProps) {
  const readerId = `pin-reader-${useId().replace(/:/g, "")}`;
  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const onScanRef = useRef(onScan);
  const [state, setState] = useState<CameraState>("starting");

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }, []);

  const start = useCallback(async () => {
    if (scannerRef.current) return;
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (!mountedRef.current) return;
      setState("starting");
      const scanner = new Html5Qrcode(readerId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (code) => {
          const value = code?.trim();
          if (!value || value.length > MAX_CODE_LENGTH || busyRef.current) return;
          busyRef.current = true;
          if (mountedRef.current) setState("validating");
          try {
            scanner.pause(true);
          } catch {
            /* kamera sudah berhenti */
          }
          try {
            await onScanRef.current(value);
          } finally {
            clearResumeTimer();
            resumeTimerRef.current = setTimeout(() => {
              busyRef.current = false;
              if (scannerRef.current !== scanner || !mountedRef.current) return;
              try {
                scanner.resume();
                setState("live");
              } catch {
                setState("stopped");
              }
            }, resumeDelayMs);
          }
        },
        () => undefined,
      );
      if (!mountedRef.current) {
        void scanner.stop().catch(() => undefined);
        return;
      }
      setState("live");
    } catch {
      scannerRef.current = null;
      if (mountedRef.current) setState("blocked");
    }
  }, [clearResumeTimer, readerId, resumeDelayMs]);

  const stop = useCallback(async () => {
    clearResumeTimer();
    busyRef.current = false;
    const scanner = scannerRef.current;
    scannerRef.current = null;
    await scanner?.stop().catch(() => undefined);
    if (mountedRef.current) setState("stopped");
  }, [clearResumeTimer]);

  const startRef = useRef(start);

  useEffect(() => {
    startRef.current = start;
  }, [start]);

  useEffect(() => {
    mountedRef.current = true;
    const autoStart = setTimeout(() => {
      void startRef.current?.();
    }, 0);
    return () => {
      mountedRef.current = false;
      clearTimeout(autoStart);
      clearResumeTimer();
      const scanner = scannerRef.current;
      scannerRef.current = null;
      void scanner?.stop().catch(() => undefined);
    };
  }, [clearResumeTimer]);

  const live = state === "live" || state === "validating";
  const overlay = {
    starting: "Menyiapkan kamera dan meminta izin akses...",
    live: null,
    validating: "Memvalidasi kode peserta...",
    blocked: "Kamera tidak dapat diakses. Izinkan kamera di browser atau gunakan input kode manual di bawah.",
    stopped: "Kamera dimatikan. Aktifkan kembali untuk melanjutkan scan.",
  }[state];

  const statusLabel = {
    starting: "Menyiapkan kamera",
    live: "Kamera aktif - siap scan",
    validating: "Memvalidasi kode",
    blocked: "Kamera tidak tersedia",
    stopped: "Kamera nonaktif",
  }[state];

  return (
    <div>
      <div className={`scan-stage${live ? " is-live" : ""}`}>
        <div className="scan-reader" id={readerId} />
        {live && <div className="scan-frame" aria-hidden="true" />}
        {overlay && (
          <div className="scan-overlay">
            {state === "starting" || state === "validating" ? <LoaderCircle size={38} aria-hidden="true" /> : <Camera size={38} aria-hidden="true" />}
            <p>{overlay}</p>
          </div>
        )}
      </div>

      <div className="scan-status" role="status" aria-live="polite">
        <span className={`scan-dot${state === "live" ? " is-live" : state === "validating" || state === "starting" ? " is-busy" : ""}`} aria-hidden="true" />
        {statusLabel}
      </div>

      {state !== "starting" && (
        <button className="button button-light scan-camera-action" type="button" style={{ width: "100%" }} onClick={live ? stop : start}>
          {live ? <CameraOff size={18} aria-hidden="true" /> : <ScanLine size={18} aria-hidden="true" />}
          {live ? "Matikan kamera" : "Aktifkan kamera"}
        </button>
      )}
    </div>
  );
}
