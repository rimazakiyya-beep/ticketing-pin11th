import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { CheckInScanner } from "@/features/ticket/check-in-scanner";
import { logout } from "@/features/auth/actions";
import { getStaffSession } from "@/features/auth/session";

export const metadata = { title: "Scan Barcode | Check-in PIN 11" };

export default async function ScannerPage() {
  const session = await getStaffSession();
  if (!session) redirect("/login");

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
        <CheckInScanner />
      </main>
    </div>
  );
}
