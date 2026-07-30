import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, MapPin, QrCode, ShieldCheck, Users } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { eventConfig } from "@/config/event";

const dateFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default function Home() {
  return (
    <>
      <div className="hero">
        <SiteHeader />
        <main className="shell hero-grid">
          <div>
            <div className="eyebrow">Seminar Nasional · Edisi ke-{eventConfig.edition}</div>
            <h1 className="display">Gagasan tumbuh, masa depan bergerak.</h1>
            <p className="hero-copy">{eventConfig.name} mempertemukan mahasiswa, peneliti, dan pemikir muda untuk berbagi gagasan serta membangun kolaborasi ilmiah.</p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/daftar">Daftar sekarang <ArrowRight size={18} /></Link>
              <Link className="button button-light" href="/status">Cek status pendaftaran</Link>
            </div>
          </div>
          <aside className="event-card">
            <div className="event-number">PIN 11</div>
            <h2 className="display">Pekan Ilmiah Nasional</h2>
            <div className="event-details">
              <div className="event-detail"><CalendarDays size={22} /><div><small>Waktu tentatif</small><strong>{dateFormatter.format(new Date(eventConfig.date))} WIB</strong></div></div>
              <div className="event-detail"><MapPin size={22} /><div><small>Lokasi</small><strong>{eventConfig.venue}</strong></div></div>
              <div className="event-detail"><Users size={22} /><div><small>Target peserta</small><strong>{eventConfig.capacity.minimum}–{eventConfig.capacity.maximum} peserta</strong></div></div>
            </div>
          </aside>
        </main>
      </div>

      <section className="section section-soft" id="tentang">
        <div className="shell">
          <div className="section-head">
            <div className="eyebrow">Alur sederhana</div>
            <h2 className="display">Satu tiket untuk pengalaman yang tertata.</h2>
            <p>Pendaftaran, verifikasi pembayaran, penerbitan tiket, dan check-in berlangsung dalam satu sistem.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card"><div className="feature-icon"><Users size={21} /></div><h3>Daftar secara online</h3><p>Isi identitas dan data institusi. Nomor pendaftaran akan diterbitkan setelah data tersimpan.</p></article>
            <article className="feature-card"><div className="feature-icon"><ShieldCheck size={21} /></div><h3>Verifikasi pembayaran</h3><p>Unggah bukti transfer dan panitia akan memverifikasinya maksimal dalam alur operasional yang ditetapkan.</p></article>
            <article className="feature-card"><div className="feature-icon"><QrCode size={21} /></div><h3>Check-in dengan QR</h3><p>E-ticket dikirim melalui web dan email. Tunjukkan QR kepada petugas saat memasuki venue.</p></article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell cta">
          <div><h2 className="display">Siap menjadi bagian dari PIN 11?</h2><p>Informasi tanggal, harga tiket, dan rekening akan diperbarui setelah ditetapkan panitia.</p></div>
          <Link className="button button-primary" href="/daftar">Mulai pendaftaran <CheckCircle2 size={18} /></Link>
        </div>
      </section>
      <footer className="shell footer">Diselenggarakan oleh {eventConfig.organizer}</footer>
    </>
  );
}
