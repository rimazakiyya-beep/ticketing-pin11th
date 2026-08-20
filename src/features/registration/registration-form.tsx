"use client";

import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { registerParticipant } from "@/features/registration/actions";

export function RegistrationForm({ enabled }: { enabled: boolean }) {
  const [state, action, pending] = useActionState(registerParticipant, {});
  return (
    <form action={action} className="form-grid">
      <div className="field field-full"><label htmlFor="fullName">Nama lengkap</label><input id="fullName" name="fullName" placeholder="Sesuai identitas" autoComplete="name" minLength={3} maxLength={120} required /><small>{state.fields?.fullName}</small></div>
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" placeholder="nama@email.com" autoComplete="email" maxLength={254} required /><small>{state.fields?.email}</small></div>
      <div className="field"><label htmlFor="phone">Nomor WhatsApp</label><input id="phone" name="phone" type="tel" placeholder="08xxxxxxxxxx" autoComplete="tel" minLength={9} maxLength={20} required /><small>{state.fields?.phone}</small></div>
      <div className="field field-full"><label htmlFor="institution">Institusi / universitas</label><input id="institution" name="institution" placeholder="Contoh: Universitas Lampung" minLength={2} maxLength={160} required /><small>{state.fields?.institution}</small></div>
      <div className="field field-full"><label htmlFor="participantType">Kategori peserta</label><select id="participantType" name="participantType" defaultValue="student"><option value="student">Mahasiswa / pelajar</option><option value="general">Umum</option></select></div>
      {!enabled && <div className="field-full notice">Pendaftaran akan aktif setelah harga tiket, rekening pembayaran, dan status pendaftaran ditetapkan panitia.</div>}
      {state.error && <div className="field-full alert alert-error">{state.error}</div>}
      <button className="button button-primary field-full" disabled={!enabled || pending}>{pending ? "Mendaftarkan..." : <>Daftar sekarang <ArrowRight size={18} /></>}</button>
    </form>
  );
}
