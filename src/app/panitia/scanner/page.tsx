import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { getStaffSession } from "@/features/auth/session";
import { CheckInScanner } from "@/features/ticket/check-in-scanner";

export default async function ScannerPage() {
  const session = await getStaffSession();
  if (!session) redirect("/panitia/login");
  if (!["admin", "scanner"].includes(session.profile.role)) redirect("/panitia");
  return <><div className="page-top"><SiteHeader /><div className="shell page-title"><div className="eyebrow">Check-in</div><h1 className="display">Scanner tiket PIN 11.</h1><p>Pastikan perangkat terhubung ke internet dan izinkan akses kamera.</p></div></div><main className="shell status-search panel"><CheckInScanner /></main></>;
}
