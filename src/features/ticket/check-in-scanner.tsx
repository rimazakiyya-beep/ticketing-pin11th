"use client";

import { useState } from "react";
import { TicketScanner } from "@/features/ticket/ticket-scanner";
import { ManualTicketInput } from "@/features/ticket/manual-ticket-input";
import { createClient } from "@/lib/supabase/client";

type ScanResult = { result: string; participant_name: string | null; ticket_number: string | null; checked_in_at: string | null };

export function CheckInScanner() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string>();

  async function scan(token: string) {
    setError(undefined);
    const supabase = createClient();
    const { data, error: scanError } = await supabase.rpc("check_in_ticket", { qr_token: token, device: navigator.userAgent.slice(0, 500) });
    if (scanError || !data?.[0]) {
      setError(scanError?.message.includes("not_authorized") ? "Sesi tidak memiliki akses scanner. Silakan login ulang." : "Tiket gagal divalidasi.");
      return;
    }
    setResult(data[0]);
  }

  return <div><TicketScanner enabled onScan={scan} /><ManualTicketInput onSubmit={scan} />{error && <div className="alert alert-error scan-feedback">{error}</div>}{result && <div className={`alert scan-feedback ${result.result === "success" ? "alert-success" : result.result === "already_checked_in" ? "alert-warning" : "alert-error"}`}><strong>{result.result === "success" ? "Check-in berhasil" : result.result === "already_checked_in" ? "Tiket sudah digunakan" : "Tiket tidak valid"}</strong>{result.participant_name && <span>{result.participant_name} · {result.ticket_number}</span>}</div>}</div>;
}
