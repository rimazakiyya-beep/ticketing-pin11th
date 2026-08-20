import { redirect } from "next/navigation";
import { getStaffSession } from "@/features/auth/session";

export default async function Home() {
  redirect((await getStaffSession()) ? "/scanner" : "/login");
}
