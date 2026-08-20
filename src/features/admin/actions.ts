"use server";

import { revalidatePath } from "next/cache";
import { getStaffSession } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { sendTicketReadyEmail } from "@/lib/email";

export type ReviewState = { error?: string; success?: string };

export async function reviewPayment(_: ReviewState, formData: FormData): Promise<ReviewState> {
  const session = await getStaffSession();
  if (!session || !["admin", "verifier"].includes(session.profile.role)) return { error: "Tidak memiliki akses verifikasi." };
  const paymentId = String(formData.get("paymentId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!paymentId || paymentId.length > 36 || !["approved", "rejected"].includes(decision)) return { error: "Keputusan tidak valid." };
  if (reason.length > 500) return { error: "Alasan penolakan maksimal 500 karakter." };
  if (decision === "rejected" && !reason) return { error: "Alasan penolakan wajib diisi." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("review_payment", { payment_id: paymentId, decision, reason: reason || null });
  if (error) return { error: "Verifikasi gagal diproses." };
  if (decision === "approved" && data?.[0]) {
    const { data: payment } = await supabase.from("payments").select("participants!inner(full_name,email,registration_number)").eq("id", paymentId).maybeSingle();
    const participant = Array.isArray(payment?.participants) ? payment.participants[0] : payment?.participants;
    if (participant) await sendTicketReadyEmail({ email: participant.email, fullName: participant.full_name, registrationNumber: participant.registration_number });
  }
  revalidatePath("/panitia");
  return { success: decision === "approved" ? "Pembayaran disetujui." : "Pembayaran ditolak." };
}
