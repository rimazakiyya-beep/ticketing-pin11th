"use client";

import { useActionState } from "react";
import { Upload } from "lucide-react";
import { uploadPaymentProof } from "@/features/status/actions";

export function PaymentProofForm() {
  const [state, action, pending] = useActionState(uploadPaymentProof, {});
  return (
    <form action={action} className="upload-form">
      <div className="field"><label htmlFor="proof">Bukti pembayaran</label><input id="proof" name="proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required /></div>
      {state.error && <div className="alert alert-error">{state.error}</div>}
      <button className="button button-primary" disabled={pending}><Upload size={18} /> {pending ? "Mengunggah..." : "Kirim bukti pembayaran"}</button>
    </form>
  );
}
