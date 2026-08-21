import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";

export type BackendReadiness =
  | { ready: true }
  | { ready: false; reason: "not-configured" | "missing-rpc" | "unreachable" };

/**
 * Memastikan backend Supabase sudah punya RPC `checkin_peserta` sebelum halaman
 * scanner dipakai. Mencegah kondisi frontend versi baru sudah live sementara
 * migration database belum dijalankan.
 *
 * Pemanggilan dilakukan dengan kode sengaja kosong: RPC menolak lebih dulu pada
 * pemeriksaan role/kode, jadi tidak ada data peserta yang berubah.
 */
export async function checkBackendReadiness(): Promise<BackendReadiness> {
  if (!isSupabaseConfigured()) return { ready: false, reason: "not-configured" };

  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("checkin_peserta", { kode: "" });
    if (!error) return { ready: true };

    const message = error.message?.toLowerCase() ?? "";
    const missing =
      error.code === "PGRST202" ||
      error.code === "42883" ||
      message.includes("could not find the function") ||
      message.includes("schema cache");

    if (missing) return { ready: false, reason: "missing-rpc" };

    // Error lain (mis. not_authorized) berarti function ADA dan merespons.
    return { ready: true };
  } catch {
    return { ready: false, reason: "unreachable" };
  }
}
