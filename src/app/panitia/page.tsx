import Link from "next/link";
import { redirect } from "next/navigation";
import { CreditCard, ExternalLink, LogOut, ScanLine, TicketCheck, Users } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { eventConfig } from "@/config/event";
import { logout } from "@/features/auth/actions";
import { getStaffSession } from "@/features/auth/session";
import { ReviewButtons } from "@/features/admin/review-buttons";
import { createClient } from "@/lib/supabase/server";

export default async function StaffPage() {
  const session = await getStaffSession();
  if (!session) redirect("/panitia/login");
  if (session.profile.role === "scanner") redirect("/panitia/scanner");
  const supabase = await createClient();
  const [{ data: stats }, { data: payments }] = await Promise.all([
    supabase.rpc("dashboard_stats", { event_slug: eventConfig.slug }),
    supabase.from("payments").select("id,amount,status,expires_at,proof_path,participants!inner(full_name,email,registration_number,institution,events!inner(slug))").eq("participants.events.slug", eventConfig.slug).order("created_at", { ascending: false }).limit(50),
  ]);
  const summary = stats?.[0];
  const rows = await Promise.all((payments ?? []).map(async (payment) => ({ ...payment, proofUrl: payment.proof_path ? (await supabase.storage.from("payment-proofs").createSignedUrl(payment.proof_path, 300)).data?.signedUrl : null })));

  return <><div className="page-top"><SiteHeader /><div className="shell admin-heading"><div><div className="eyebrow">Area panitia · {session.profile.role}</div><h1 className="display">Operasional PIN 11.</h1><p>Selamat datang, {session.profile.full_name}.</p></div><div className="admin-actions"><Link className="button button-primary" href="/panitia/scanner"><ScanLine size={18} /> Buka scanner</Link><form action={logout}><button className="button button-light"><LogOut size={18} /> Keluar</button></form></div></div></div>
    <main className="shell section"><div className="admin-grid"><div className="stat-card"><Users size={20} /><strong>{summary?.total_participants ?? 0}</strong><span>Peserta terdaftar</span></div><div className="stat-card"><CreditCard size={20} /><strong>{summary?.waiting_review ?? 0}</strong><span>Menunggu verifikasi</span></div><div className="stat-card"><TicketCheck size={20} /><strong>{summary?.checked_in ?? 0}</strong><span>Sudah check-in</span></div></div>
      <section className="panel"><div className="panel-heading"><div><h2 className="display">Pembayaran peserta</h2><p className="panel-sub">Menampilkan 50 pendaftaran terbaru.</p></div></div><div className="payment-list">{rows.length === 0 ? <div className="empty-state">Belum ada pendaftaran.</div> : rows.map((payment) => { const participant = Array.isArray(payment.participants) ? payment.participants[0] : payment.participants; return <article className="payment-row" key={payment.id}><div className="payment-person"><strong>{participant?.full_name}</strong><span>{participant?.registration_number} · {participant?.institution}</span><small>{participant?.email}</small></div><div className="payment-meta"><span className="badge">{payment.status}</span><strong>Rp{Number(payment.amount ?? 0).toLocaleString("id-ID")}</strong>{payment.proofUrl ? <a href={payment.proofUrl} target="_blank" rel="noreferrer">Lihat bukti <ExternalLink size={13} /></a> : <small>Belum ada bukti</small>}</div>{payment.status === "waiting_review" && <ReviewButtons paymentId={payment.id} />}</article>; })}</div></section>
    </main></>;
}
