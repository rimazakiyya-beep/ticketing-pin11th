"use client";

import { useEffect } from "react";

export default function ScannerError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="shell status-search panel">
      <div className="alert alert-error"><strong>Scanner gagal dimuat.</strong><span>{error.message || "Terjadi kesalahan pada browser."}</span></div>
      <button className="button button-primary" type="button" onClick={reset} style={{ marginTop: 16, width: "100%" }}>Coba lagi</button>
    </main>
  );
}
