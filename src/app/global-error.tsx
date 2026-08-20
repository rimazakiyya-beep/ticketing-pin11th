"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="id">
      <body style={{ margin: 0, fontFamily: "Inter, system-ui, sans-serif", background: "#e7f2f8", color: "#16233d" }}>
        <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
          <div style={{ width: "min(430px, 100%)", padding: 26, borderRadius: 22, background: "#fff", boxShadow: "0 26px 60px rgba(32,63,154,.18)" }}>
            <h1 style={{ margin: "0 0 10px", fontSize: 22, color: "#203f9a" }}>Aplikasi gagal dimuat</h1>
            <p style={{ margin: "0 0 18px", fontSize: 14, lineHeight: 1.6, color: "#5b6b84" }}>
              Terjadi kesalahan di server. Coba muat ulang halaman. Bila terus terjadi, hubungi pengelola aplikasi.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ width: "100%", minHeight: 52, border: 0, borderRadius: 999, background: "#203f9a", color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer" }}
            >
              Coba lagi
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
