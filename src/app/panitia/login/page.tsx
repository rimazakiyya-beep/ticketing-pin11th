import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { LoginForm } from "@/features/auth/login-form";
import { getStaffSession } from "@/features/auth/session";

export default async function StaffLoginPage() {
  if (await getStaffSession()) redirect("/panitia");
  return (
    <><div className="page-top"><SiteHeader /><div className="shell page-title"><div className="eyebrow">Akses terbatas</div><h1 className="display">Masuk sebagai panitia.</h1><p>Gunakan akun yang telah didaftarkan oleh administrator.</p></div></div><main className="shell status-search panel"><LoginForm /></main></>
  );
}
