import { z } from "zod";

export const registrationSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter").max(120, "Nama lengkap maksimal 120 karakter"),
  email: z.string().trim().max(254, "Email terlalu panjang").pipe(z.email("Alamat email tidak valid")).transform((value) => value.toLowerCase()),
  phone: z.string().trim().min(9, "Nomor WhatsApp tidak valid").max(20),
  institution: z.string().trim().min(2, "Institusi wajib diisi").max(160, "Institusi maksimal 160 karakter"),
  participantType: z.enum(["student", "general"]),
});

export type RegistrationInput = z.infer<typeof registrationSchema>;
