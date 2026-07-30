"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { registrationSchema } from "@/features/registration/schema";
import { setParticipantAccess } from "@/features/status/access";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import { eventConfig } from "@/config/event";
import { sendRegistrationEmail } from "@/lib/email";

export type RegistrationState = { error?: string; fields?: Record<string, string> };

const errors: Record<string, string> = {
  registration_closed: "Pendaftaran belum dibuka oleh panitia.",
  ticket_price_unavailable: "Harga tiket belum ditetapkan.",
  event_full: "Kuota peserta sudah penuh.",
  email_already_registered: "Email ini sudah terdaftar. Gunakan halaman cek status.",
  registration_conflict: "Pendaftaran tidak dapat diproses. Silakan coba kembali.",
};

export async function registerParticipant(_: RegistrationState, formData: FormData): Promise<RegistrationState> {
  const input = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    institution: String(formData.get("institution") ?? ""),
    participantType: String(formData.get("participantType") ?? ""),
  };
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return { error: "Periksa kembali data pendaftaran.", fields: Object.fromEntries(Object.entries(flattened).map(([key, value]) => [key, value?.[0] ?? "Tidak valid"])) };
  }

  const token = randomBytes(32).toString("base64url");
  const supabase = createPublicServerClient();
  const { data, error } = await supabase.rpc("register_participant", {
    event_slug: eventConfig.slug,
    full_name: parsed.data.fullName,
    email: parsed.data.email,
    phone: parsed.data.phone,
    institution: parsed.data.institution,
    participant_type: parsed.data.participantType,
    portal_token: token,
  });

  if (error || !data?.[0]) {
    const key = Object.keys(errors).find((item) => error?.message.includes(item));
    return { error: key ? errors[key] : "Pendaftaran gagal diproses. Silakan coba lagi." };
  }

  await setParticipantAccess({ registrationNumber: data[0].registration_number, email: parsed.data.email.toLowerCase(), token });
  await sendRegistrationEmail({ email: parsed.data.email, fullName: parsed.data.fullName, registrationNumber: data[0].registration_number, accessCode: token });
  redirect("/status?registered=1");
}
