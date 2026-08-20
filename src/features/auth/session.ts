import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";

export async function getStaffSession() {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: profile } = await supabase
      .from("staff_profiles")
      .select("full_name, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "admin") return null;
    return { user, profile };
  } catch {
    // Supabase tidak dapat dihubungi atau env salah: perlakukan sebagai tidak ada sesi
    // supaya halaman tetap ter-render dan mengarahkan admin ke /login.
    return null;
  }
}
