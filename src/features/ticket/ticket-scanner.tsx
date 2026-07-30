"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";

type ScannerProps = {
  enabled?: boolean;
  onScan?: (token: string) => Promise<void> | void;
};

export function TicketScanner({ enabled = false, onScan }: ScannerProps) {
  const readerId = `ticket-reader-${useId().replace(/:/g, "")}`;
  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState(enabled ? "Kamera siap diaktifkan" : "Login panitia diperlukan");

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
      void scannerRef.current?.stop().catch(() => undefined);
    };
  }, []);

  async function start() {
    if (!enabled) return;
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode(readerId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        async (token) => {
          setMessage("Memvalidasi tiket...");
          scanner.pause(true);
          try {
            await onScan?.(token);
          } finally {
            resumeTimerRef.current = setTimeout(() => {
              if (scannerRef.current === scanner) {
                scanner.resume();
                setMessage("Arahkan kamera ke QR tiket");
              }
            }, 1800);
          }
        },
        () => undefined,
      );
      setActive(true);
      setMessage("Arahkan kamera ke QR tiket");
    } catch {
      scannerRef.current = null;
      setMessage("Kamera tidak dapat diakses. Periksa izin browser.");
    }
  }

  async function stop() {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    await scannerRef.current?.stop().catch(() => undefined);
    scannerRef.current = null;
    setActive(false);
    setMessage("Kamera dihentikan");
  }

  return (
    <div>
      <div className="scanner-stage">
        <div className="scanner-box" id={readerId} />
        {!active && <div className="scanner-placeholder"><Camera size={42} /><p>{message}</p></div>}
      </div>
      <button className="button button-light" type="button" disabled={!enabled} onClick={active ? stop : start} style={{ marginTop: 14, width: "100%" }}>
        {active ? <CameraOff size={18} /> : <Camera size={18} />}
        {active ? "Matikan kamera" : "Aktifkan kamera"}
      </button>
    </div>
  );
}
