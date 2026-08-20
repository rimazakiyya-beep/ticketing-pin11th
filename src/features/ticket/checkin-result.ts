export type RpcRow = {
  result: string;
  nama_lengkap: string | null;
  waktu_checkin: string | null;
};

export type Feedback =
  | { kind: "success"; name: string | null; at: string | null }
  | { kind: "duplicate"; name: string | null; at: string | null }
  | { kind: "invalid" }
  | { kind: "unauthorized" }
  | { kind: "network" };

export const MAX_CODE_LENGTH = 128;

/** Memetakan hasil RPC `checkin_peserta` ke satu state feedback UI. */
export function mapCheckinResult(
  row: RpcRow | null | undefined,
  errorMessage?: string | null,
): Feedback {
  if (errorMessage) {
    return errorMessage.includes("not_authorized") ? { kind: "unauthorized" } : { kind: "network" };
  }
  if (!row) return { kind: "network" };
  if (row.result === "success") return { kind: "success", name: row.nama_lengkap, at: row.waktu_checkin };
  if (row.result === "already_checked_in") return { kind: "duplicate", name: row.nama_lengkap, at: row.waktu_checkin };
  return { kind: "invalid" };
}
