"use client";

import { RotateCcw } from "lucide-react";

export default function ScannerError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="checkin-app">
      <main className="checkin-main">
        <div className="result-panel result-invalid">
          <strong>Scanner gagal dimuat</strong>
          <span className="result-meta">Terjadi kesalahan saat memuat halaman scan. Coba muat ulang, atau login kembali bila masalah berlanjut.</span>
        </div>
        <button className="button button-pin" type="button" onClick={reset}>
          <RotateCcw size={18} aria-hidden="true" /> Coba lagi
        </button>
      </main>
    </div>
  );
}
