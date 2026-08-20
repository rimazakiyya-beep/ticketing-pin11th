import { redirect } from "next/navigation";
import { LogOut, QrCode, ReceiptText } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { eventConfig } from "@/config/event";
import { PaymentProofForm } from "@/features/payment/payment-proof-form";
import { StatusAccessForm } from "@/features/status/status-access-form";
import { disconnectRegistration } from "@/features/status/actions";
import { clearParticipantAccess, getParticipantAccess } from "@/features/status/access";
import { TicketView } from "@/features/ticket/ticket-view";
import { createAdminClient } from "@/lib/supabase/admin";

const statusLabels = { waiting_payment: "Menunggu pembayaran", waiting_review: "Menunggu verifikasi", approved: "Pembayaran disetujui", rejected: "Pembayaran ditolak", expired: "Pendaftaran kedaluwarsa" } as const;
const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export default async function StatusPage({ searchParams }: { searchParams: Promise<{ registered?: string; submitted?: string; delivery?: string }> }) {
  const query = await searchParams;
  const access = await getParticipantAccess();
  if (!access) return <><div className="page-top"><SiteHeader /><div className="shell page-title"><div className="eyebrow">Status pendaftaran</div><h1 className="display">Lacak pendaftaranmu.</h1><p>Masukkan nomor pendaftaran, email, dan kode akses rahasia.</p></div></div><main className="shell status-search panel">{query.registered && <div className={`alert ${query.delivery === "sent" ? "alert-success" : "alert-warning"}`}>{query.delivery === "sent" ? "Pendaftaran berhasil. Nomor pendaftaran dan kode akses telah dikirim ke email." : "Pendaftaran berhasil, tetapi email akses belum dapat dikirim. Hubungi panitia dengan email yang didaftarkan."}</div>}<StatusAccessForm /></main></>;

  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("get_registration_status", { registration_number: access.registrationNumber, email: access.email, portal_token: access.token });
  const status = data?.[0];
  if (error || !status) {
    await clearParticipantAccess();
    redirect("/status?invalid=1");
  }
  const canUpload = ["waiting_payment", "rejected"].includes(status.payment_status);

  return <><div className="page-top"><SiteHeader /><div className="shell page-title"><div className="eyebrow">Portal peserta</div><h1 className="display">Halo, {status.participant_full_name}.</h1><p>Pantau pembayaran dan simpan e-ticket dari halaman ini.</p></div></div><main className="shell participant-portal">
    {query.registered && <div className="alert alert-success"><strong>Pendaftaran berhasil.</strong><span>Nomor: {status.participant_registration_number}</span><span>Kode akses: <code>{access.token}</code></span><span>Simpan kode akses ini. Kode juga dikirim melalui email jika layanan email telah aktif.</span></div>}
    {query.submitted && <div className="alert alert-success">Bukti pembayaran berhasil dikirim.</div>}
    <section className="panel portal-summary"><div><span className="badge">{statusLabels[status.payment_status as keyof typeof statusLabels]}</span><h2 className="display">{status.participant_registration_number}</h2><p>{status.participant_email} · {status.participant_institution}</p></div><form action={disconnectRegistration}><button className="button button-light"><LogOut size={16} /> Keluar</button></form></section>
    {status.payment_status === "approved" && status.ticket_number ? <TicketView token={access.token} name={status.participant_full_name} institution={status.participant_institution} ticketNumber={status.ticket_number} checkedInAt={status.checked_in_at} /> : <section className="panel payment-panel"><div className="payment-heading"><ReceiptText size={28} /><div><h2 className="display">Pembayaran tiket</h2><p className="panel-sub">Selesaikan maksimal {new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" }).format(new Date(status.payment_expires_at))} WIB.</p></div></div><div className="summary-row"><span>Jumlah</span><strong>{currency.format(status.payment_amount)}</strong></div>{eventConfig.paymentAccount ? <div className="bank-box"><span>{eventConfig.paymentAccount.bankName}</span><strong>{eventConfig.paymentAccount.accountNumber}</strong><span>a.n. {eventConfig.paymentAccount.accountHolder}</span></div> : <div className="notice">Rekening pembayaran belum ditetapkan panitia. Jangan melakukan transfer sebelum informasi resmi tersedia.</div>}{status.payment_status === "waiting_review" && <div className="alert alert-warning">Bukti pembayaran sedang diperiksa panitia.</div>}{status.payment_status === "rejected" && <div className="alert alert-error">Bukti pembayaran ditolak. Silakan unggah bukti yang benar.</div>}{status.payment_status === "expired" && <div className="alert alert-error">Batas pembayaran sudah berakhir. Hubungi panitia.</div>}{canUpload && eventConfig.paymentAccount && <PaymentProofForm />}</section>}
    {!status.ticket_number && <div className="panel ticket-waiting"><QrCode size={32} /><div><strong>QR tiket belum tersedia</strong><p>Tiket otomatis terbit setelah pembayaran disetujui.</p></div></div>}
  </main></>;
}
