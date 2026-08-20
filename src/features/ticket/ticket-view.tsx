import { createHash } from "node:crypto";
import Image from "next/image";
import QRCode from "qrcode";
import { CalendarDays, MapPin, TicketCheck } from "lucide-react";
import { eventConfig } from "@/config/event";

export async function TicketView({ token, name, institution, ticketNumber, checkedInAt }: { token: string; name: string; institution: string; ticketNumber: string; checkedInAt: string | null }) {
  const ticketToken = createHash("sha256").update(token).digest("hex");
  const qr = await QRCode.toDataURL(ticketToken, { width: 320, margin: 2, errorCorrectionLevel: "M", color: { dark: "#10251A", light: "#FFFFFF" } });
  return (
    <section className="ticket-card">
      <div className="ticket-copy"><div className="eyebrow">E-ticket resmi</div><h2 className="display">{eventConfig.name} ke-{eventConfig.edition}</h2><div className="ticket-person"><small>Peserta</small><strong>{name}</strong><span>{institution}</span></div><div className="ticket-facts"><span><CalendarDays size={16} /> Tanggal tentatif: 20 September 2026, 09.00 WIB</span><span><MapPin size={16} /> {eventConfig.venue}</span></div><span className={`badge ${checkedInAt ? "badge-success" : ""}`}><TicketCheck size={14} /> {checkedInAt ? "Sudah check-in" : "Belum check-in"}</span></div>
      <div className="ticket-qr"><Image src={qr} alt={`QR tiket ${ticketNumber}`} width={220} height={220} unoptimized /><strong>{ticketNumber}</strong><small>Tunjukkan QR ini kepada petugas.</small></div>
    </section>
  );
}
