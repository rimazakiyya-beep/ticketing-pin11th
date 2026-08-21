"use client";

import { useState } from "react";
import { TicketScanner } from "@/features/ticket/ticket-scanner";
import { ManualTicketInput } from "@/features/ticket/manual-ticket-input";
import { MAX_CODE_LENGTH, mapCheckinResult, type Feedback, type RpcRow } from "@/features/ticket/checkin-result";
import { createClient } from "@/lib/supabase/client";

const timeFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

function formatTime(value: string | null) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : `${timeFormatter.format(parsed)} WIB`;
}

export function CheckInScanner() {
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function scan(code: string) {
    const value = code.trim();
    if (!value || value.length > MAX_CODE_LENGTH) {
      setFeedback({ kind: "invalid" });
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase.rpc("checkin_peserta", { kode: value });
    setFeedback(mapCheckinResult((data as RpcRow[] | null)?.[0], error));
  }

  return (
    <>
      <section className="checkin-card">
        <TicketScanner onScan={scan} />
        <ManualTicketInput onSubmit={scan} />
      </section>

      <section aria-live="polite">
        {!feedback && <div className="result-panel result-idle">Belum ada kode yang divalidasi.</div>}

        {feedback?.kind === "success" && (
          <div className="result-panel result-success">
            <strong>Check-in berhasil</strong>
            {feedback.name && <span className="result-name">{feedback.name}</span>}
            {formatTime(feedback.at) && <span className="result-meta">{formatTime(feedback.at)}</span>}
          </div>
        )}

        {feedback?.kind === "duplicate" && (
          <div className="result-panel result-duplicate">
            <strong>Sudah check-in sebelumnya</strong>
            {feedback.name && <span className="result-name">{feedback.name}</span>}
            <span className="result-meta">{formatTime(feedback.at) ? `Check-in: ${formatTime(feedback.at)}` : "Waktu check-in tidak tercatat."}</span>
          </div>
        )}

        {feedback?.kind === "invalid" && (
          <div className="result-panel result-invalid">
            <strong>Kode tidak ditemukan</strong>
            <span className="result-meta">Periksa barcode peserta, lalu coba scan atau masukkan kode lagi.</span>
          </div>
        )}

        {feedback?.kind === "unauthorized" && (
          <div className="result-panel result-invalid">
            <strong>Akses ditolak</strong>
            <span className="result-meta">Sesi ini bukan admin. Silakan keluar dan login ulang dengan akun admin.</span>
          </div>
        )}

        {feedback?.kind === "backend-outdated" && (
          <div className="result-panel result-invalid">
            <strong>Server belum siap</strong>
            <span className="result-meta">Fungsi check-in belum tersedia di database. Migration Supabase belum dijalankan. Hubungi pengelola aplikasi sebelum melanjutkan check-in.</span>
          </div>
        )}

        {feedback?.kind === "network" && (
          <div className="result-panel result-warning">
            <strong>Koneksi bermasalah</strong>
            <span className="result-meta">Kode belum tervalidasi. Periksa jaringan, lalu scan ulang kode yang sama.</span>
          </div>
        )}
      </section>
    </>
  );
}
