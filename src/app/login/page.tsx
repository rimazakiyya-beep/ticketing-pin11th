import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/login-form";
import { getStaffSession } from "@/features/auth/session";

export const metadata = { title: "Masuk Admin | Check-in PIN 11" };

export default async function LoginPage() {
  if (await getStaffSession()) redirect("/scanner");

  return (
    <div className="login-shell">
      <main className="login-card">
        <div className="login-brand">
          <div className="login-mark" aria-hidden="true">PIN</div>
          <div className="login-brand-text">
            <strong>PIN 11 CHECK-IN</strong>
            <span>Pekan Ilmiah Nasional ke-11</span>
          </div>
        </div>
        <h1>Masuk sebagai admin.</h1>
        <div className="login-rule" aria-hidden="true" />
        <p>Aplikasi ini hanya untuk admin yang memvalidasi barcode peserta di pintu masuk.</p>
        <LoginForm />
        <p className="login-note">Akun non-admin tidak memiliki akses ke halaman scan.</p>
      </main>
    </div>
  );
}
