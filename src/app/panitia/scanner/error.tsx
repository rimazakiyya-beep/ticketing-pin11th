"use client";

export default function ScannerError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="shell status-search panel">
      <div className="alert alert-error"><strong>Scanner gagal dimuat.</strong><span>Terjadi kesalahan saat memuat scanner.</span></div>
      <button className="button button-primary" type="button" onClick={reset} style={{ marginTop: 16, width: "100%" }}>Coba lagi</button>
    </main>
  );
}
