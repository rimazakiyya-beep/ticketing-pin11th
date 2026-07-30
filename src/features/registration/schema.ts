import { z } from "zod";

export const registrationSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter"),
  email: z.email("Alamat email tidak valid"),
  phone: z.string().trim().min(9, "Nomor WhatsApp tidak valid").max(20),
  institution: z.string().trim().min(2, "Institusi wajib diisi"),
  participantType: z.enum(["student", "general"]),
});

export type RegistrationInput = z.infer<typeof registrationSchema>;
