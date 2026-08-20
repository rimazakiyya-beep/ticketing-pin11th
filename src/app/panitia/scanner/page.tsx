import { redirect } from "next/navigation";
import { getStaffSession } from "@/features/auth/session";

export default async function LegacyScannerPage() {
  const session = await getStaffSession();
  if (!session) redirect("/login");
  redirect("/scanner");
}
