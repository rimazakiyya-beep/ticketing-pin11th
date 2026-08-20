"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { consumeRateLimit } from "@/lib/rate-limit";

export type AuthState = { error?: string };

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Email dan kata sandi wajib diisi." };
  if (email.length > 254 || password.length > 256) return { error: "Email atau kata sandi tidak valid." };
  if (!await consumeRateLimit("staff-login", email.toLowerCase(), 10, 15 * 60)) return { error: "Terlalu banyak percobaan login. Silakan coba lagi nanti." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email atau kata sandi tidak valid." };

  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("staff_profiles").select("role").eq("user_id", user?.id ?? "").maybeSingle();
  if (!profile || profile.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "Akun tidak memiliki akses." };
  }

  redirect("/scanner");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
