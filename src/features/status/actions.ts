"use server";

import { redirect } from "next/navigation";
import { clearParticipantAccess, getParticipantAccess, setParticipantAccess } from "@/features/status/access";
import { hasValidPaymentProofSignature, type PaymentProofMime } from "@/features/payment/file-validation";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rate-limit";

export type StatusState = { error?: string };

export async function accessRegistration(_: StatusState, formData: FormData): Promise<StatusState> {
  const registrationNumber = String(formData.get("registrationNumber") ?? "").trim().toUpperCase();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("accessCode") ?? "").trim();
  if (!registrationNumber || !email || !token) return { error: "Semua data akses wajib diisi." };
  if (registrationNumber.length > 40 || email.length > 254 || token.length < 20 || token.length > 128) return { error: "Data akses tidak valid." };
  if (!await consumeRateLimit("participant-access", `${registrationNumber}:${email}`, 10, 15 * 60)) return { error: "Terlalu banyak percobaan. Silakan coba lagi nanti." };

  const supabase = createAdminClient();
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
  if (!await consumeRateLimit("payment-upload", access.registrationNumber, 5, 60 * 60)) return { error: "Terlalu banyak percobaan unggah. Silakan coba lagi nanti." };
  const file = formData.get("proof");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih bukti pembayaran." };
  if (file.size > 5 * 1024 * 1024) return { error: "Ukuran berkas maksimal 5 MB." };
  const extensions: Record<PaymentProofMime, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  if (!(file.type in extensions)) return { error: "Format harus JPG, PNG, atau WebP." };
  const mime = file.type as PaymentProofMime;
  if (!await hasValidPaymentProofSignature(file, mime)) return { error: "Isi berkas tidak sesuai dengan format yang dipilih." };

  const adminSupabase = createAdminClient();
  const credentials = { registration_number: access.registrationNumber, email: access.email, portal_token: access.token };
  const { data: statusData, error: statusError } = await adminSupabase.rpc("get_registration_status", credentials);
  const status = statusData?.[0];
  if (statusError || !status) return { error: "Sesi peserta tidak valid. Masukkan kembali kode akses." };
  if (!["waiting_payment", "rejected"].includes(status.payment_status) || new Date(status.payment_expires_at).getTime() <= Date.now()) return { error: "Bukti pembayaran tidak dapat diunggah pada status ini." };

  const path = `${access.registrationNumber}/${crypto.randomUUID()}.${extensions[mime]}`;
  const { error: uploadError } = await adminSupabase.storage.from("payment-proofs").upload(path, file, { contentType: mime, upsert: false });
  if (uploadError) return { error: "Bukti pembayaran gagal diunggah." };

  const { data, error } = await adminSupabase.rpc("submit_payment_proof", { ...credentials, proof_path: path });
  const result = data?.[0];
  if (error || !result || result.submitted_proof_path !== path || result.status !== "waiting_review") {
    await adminSupabase.storage.from("payment-proofs").remove([path]);
    if (result?.status === "expired") return { error: "Batas pembayaran telah berakhir." };
    return { error: "Bukti pembayaran gagal dikirim untuk verifikasi." };
  }
  const previousPath = status.payment_proof_path;
  if (typeof previousPath === "string" && previousPath !== path && previousPath.startsWith(`${access.registrationNumber}/`)) {
    await adminSupabase.storage.from("payment-proofs").remove([previousPath]);
  }
  redirect("/status?submitted=1");
}
