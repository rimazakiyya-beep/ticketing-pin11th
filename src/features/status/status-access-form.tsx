"use client";

import { useActionState } from "react";
import { Search } from "lucide-react";
import { accessRegistration } from "@/features/status/actions";

export function StatusAccessForm() {
  const [state, action, pending] = useActionState(accessRegistration, {});
  return (
    <form action={action} className="form-grid">
      <div className="field field-full"><label htmlFor="registrationNumber">Nomor pendaftaran</label><input id="registrationNumber" name="registrationNumber" placeholder="PIN11-000001" maxLength={40} required /></div>
      <div className="field field-full"><label htmlFor="email">Email</label><input id="email" name="email" type="email" maxLength={254} required /></div>
      <div className="field field-full"><label htmlFor="accessCode">Kode akses</label><input id="accessCode" name="accessCode" type="password" minLength={20} maxLength={128} autoComplete="off" required /></div>
      {state.error && <div className="field-full alert alert-error">{state.error}</div>}
      <button className="button button-primary field-full" disabled={pending}><Search size={18} /> {pending ? "Memeriksa..." : "Buka pendaftaran"}</button>
    </form>
  );
}
