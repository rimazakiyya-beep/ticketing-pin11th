"use client";

import { useActionState } from "react";
import { Check, X } from "lucide-react";
import { reviewPayment } from "@/features/admin/actions";

export function ReviewButtons({ paymentId }: { paymentId: string }) {
  const [state, action, pending] = useActionState(reviewPayment, {});
  return (
    <form action={action} className="review-form">
      <input type="hidden" name="paymentId" value={paymentId} />
      <input name="reason" placeholder="Alasan jika ditolak" maxLength={500} />
      {state.error && <small>{state.error}</small>}
      <div className="review-actions"><button className="button button-light" name="decision" value="rejected" disabled={pending}><X size={16} /> Tolak</button><button className="button button-primary" name="decision" value="approved" disabled={pending}><Check size={16} /> Setujui</button></div>
    </form>
  );
}
