import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { CheckInScanner } from "@/features/ticket/check-in-scanner";
import { checkBackendReadiness } from "@/features/ticket/backend-readiness";
import { logout } from "@/features/auth/actions";
import { getStaffSession } from "@/features/auth/session";

export const metadata = { title: "Scan Barcode | Check-in PIN 11" };
export const dynamic = "force-dynamic";

const readinessMessage: Record<string, string> = {
  "not-configured": "Konfigurasi Supabase belum lengkap di server. Aplikasi belum bisa memvalidasi kode peserta.",
  "missing-rpc": "Database belum memiliki fungsi check-in. Migration Supabase perlu dijalankan sebelum scan dipakai.",
  unreachable: "Server database tidak dapat dihubungi. Periksa koneksi, lalu muat ulang halaman.",
};

export default async function ScannerPage() {
  const session = await getStaffSession();
  if (!session) redirect("/login");

  const readiness = await checkBackendReadiness();

  return (
    <div className="checkin-app">
      <header className="checkin-header">
        <div className="shell checkin-header-inner">
          <div className="checkin-identity">
            <div className="checkin-mark" aria-hidden="true">PIN</div>
            <div>
              <strong>PIN 11 Check-in</strong>
              <span>Admin: {session.profile.full_name}</span>
            </div>
          </div>
          <form action={logout}>
            <button className="button button-ghost" type="submit">
              <LogOut size={17} aria-hidden="true" /> Keluar
            </button>
          </form>
        </div>
      </header>

      <main className="checkin-main">
        <div className="checkin-intro">
          <h1>Scan barcode peserta.</h1>
          <p>Arahkan barcode peserta ke area kamera. Bila kamera tidak bisa dipakai, masukkan kode unik secara manual.</p>
        </div>

        {!readiness.ready && (
          <div className="result-panel result-invalid" role="alert">
            <strong>Backend belum siap</strong>
            <span className="result-meta">{readinessMessage[readiness.reason]}</span>
          </div>
        )}

        <CheckInScanner />
      </main>
    </div>
  );
}
