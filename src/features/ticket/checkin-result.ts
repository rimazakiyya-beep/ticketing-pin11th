export type RpcRow = {
  result: string;
  nama_lengkap: string | null;
  waktu_checkin: string | null;
};

export type RpcError = {
  code?: string;
  message?: string;
};

export type Feedback =
  | { kind: "success"; name: string | null; at: string | null }
  | { kind: "duplicate"; name: string | null; at: string | null }
  | { kind: "invalid" }
  | { kind: "unauthorized" }
  | { kind: "backend-outdated" }
  | { kind: "network" };

export const MAX_CODE_LENGTH = 128;

/**
 * Kode error PostgREST/Postgres saat function `checkin_peserta` belum ada di
 * database. Terjadi bila frontend versi baru sudah live tetapi migration
 * Supabase belum dijalankan.
 */
const MISSING_FUNCTION_CODES = new Set(["PGRST202", "PGRST203", "42883", "404"]);

function isMissingFunction(error: RpcError) {
  if (error.code && MISSING_FUNCTION_CODES.has(error.code)) return true;
  const message = error.message?.toLowerCase() ?? "";
  return (
    message.includes("could not find the function") ||
    message.includes("does not exist") ||
    message.includes("schema cache")
  );
}

/** Memetakan hasil RPC `checkin_peserta` ke satu state feedback UI. */
export function mapCheckinResult(
  row: RpcRow | null | undefined,
  error?: RpcError | null,
): Feedback {
  if (error) {
    if (error.message?.includes("not_authorized")) return { kind: "unauthorized" };
    if (isMissingFunction(error)) return { kind: "backend-outdated" };
    return { kind: "network" };
  }
  if (!row) return { kind: "network" };
  if (row.result === "success") return { kind: "success", name: row.nama_lengkap, at: row.waktu_checkin };
  if (row.result === "already_checked_in") return { kind: "duplicate", name: row.nama_lengkap, at: row.waktu_checkin };
  return { kind: "invalid" };
}
