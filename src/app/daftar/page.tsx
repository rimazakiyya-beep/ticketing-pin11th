import { CalendarDays, Clock3, MapPin } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { eventConfig } from "@/config/event";
import { RegistrationForm } from "@/features/registration/registration-form";
import { createPublicServerClient } from "@/lib/supabase/public-server";

const eventDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(eventConfig.date));
const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export default async function RegistrationPage() {
  const supabase = createPublicServerClient();
  const { data: event } = await supabase.from("events").select("registration_open,ticket_price").eq("slug", eventConfig.slug).maybeSingle();
  const enabled = Boolean(event?.registration_open && event.ticket_price !== null && eventConfig.paymentAccount);
  const price = event?.ticket_price ?? eventConfig.ticketPrice;

  return (
    <><div className="page-top"><SiteHeader /><div className="shell page-title"><div className="eyebrow">Pendaftaran peserta</div><h1 className="display">Amankan tempatmu di PIN 11.</h1><p>Isi data dengan benar. Informasi ini akan digunakan pada tiket dan email konfirmasi.</p></div></div>
      <main className="shell form-layout"><section className="panel">{eventConfig.testMode && <div className="alert alert-warning" style={{ marginBottom: 20 }}><strong>Mode uji coba</strong><span>Harga dan rekening pada halaman ini adalah data dummy. Jangan melakukan transfer nyata.</span></div>}<h2 className="display">Data peserta</h2><p className="panel-sub">Semua kolom wajib diisi.</p><RegistrationForm enabled={enabled} /></section>
        <aside className="panel summary"><h2 className="display">Ringkasan acara</h2><div className="summary-row"><span><CalendarDays size={16} /> Waktu</span><strong>{eventDate} WIB*</strong></div><div className="summary-row"><span><MapPin size={16} /> Venue</span><strong>{eventConfig.venue}</strong></div><div className="summary-row"><span><Clock3 size={16} /> Pembayaran</span><strong>{eventConfig.paymentWindowHours} jam</strong></div><div className="summary-row"><span>Harga</span><strong>{price === null ? "Segera diumumkan" : currency.format(price)}</strong></div><small>*Tanggal dan waktu masih tentatif.</small></aside>
      </main></>
  );
}
