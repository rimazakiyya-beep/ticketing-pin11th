"use server";

import { redirect } from "next/navigation";
import { clearParticipantAccess, getParticipantAccess, setParticipantAccess } from "@/features/status/access";
import { createPublicServerClient } from "@/lib/supabase/public-server";

export type StatusState = { error?: string };

export async function accessRegistration(_: StatusState, formData: FormData): Promise<StatusState> {
  const registrationNumber = String(formData.get("registrationNumber") ?? "").trim().toUpperCase();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("accessCode") ?? "").trim();
  if (!registrationNumber || !email || !token) return { error: "Semua data akses wajib diisi." };

  const supabase = createPublicServerClient();
  const { data, error } = await supabase.rpc("get_registration_status", { registration_number: registrationNumber, email, portal_token: token });
  if (error || !data?.length) return { error: "Data pendaftaran atau kode akses tidak cocok." };

  await setParticipantAccess({ registrationNumber, email, token });
  redirect("/status");
}

export async function disconnectRegistration() {
  await clearParticipantAccess();
  redirect("/status");
}

export async function uploadPaymentProof(_: StatusState, formData: FormData): Promise<StatusState> {
  const access = await getParticipantAccess();
  if (!access) return { error: "Sesi peserta berakhir. Masukkan kembali kode akses." };
  const file = formData.get("proof");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih bukti pembayaran." };
  if (file.size > 5 * 1024 * 1024) return { error: "Ukuran berkas maksimal 5 MB." };
  const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
  const extension = extensions[file.type];
  if (!extension) return { error: "Format harus JPG, PNG, WebP, atau PDF." };

  const path = `${access.registrationNumber}/${crypto.randomUUID()}.${extension}`;
  const supabase = createPublicServerClient();
  const { error: uploadError } = await supabase.storage.from("payment-proofs").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) return { error: "Bukti pembayaran gagal diunggah." };

  const { error } = await supabase.rpc("submit_payment_proof", { registration_number: access.registrationNumber, email: access.email, portal_token: access.token, proof_path: path });
  if (error) {
    await supabase.storage.from("payment-proofs").remove([path]);
    return { error: error.message.includes("expired") ? "Batas pembayaran telah berakhir." : "Bukti pembayaran gagal dikirim untuk verifikasi." };
  }
  redirect("/status?submitted=1");
}
