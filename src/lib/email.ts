import "server-only";

type RegistrationEmail = {
  email: string;
  fullName: string;
  registrationNumber: string;
  accessCode: string;
};

export async function sendRegistrationEmail(input: RegistrationEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { sent: false as const };

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [input.email],
      subject: `Pendaftaran ${input.registrationNumber} berhasil`,
      html: `<h1>Pendaftaran PIN 11 berhasil</h1><p>Halo ${escapeHtml(input.fullName)}, nomor pendaftaranmu adalah <strong>${input.registrationNumber}</strong>.</p><p>Kode akses: <strong>${input.accessCode}</strong></p><p>Simpan kode ini untuk membuka status dan e-ticket.</p><p><a href="${appUrl}/status">Buka status pendaftaran</a></p>`,
    }),
  });
  return { sent: response.ok };
}

export async function sendTicketReadyEmail(input: { email: string; fullName: string; registrationNumber: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { sent: false as const };
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [input.email],
      subject: `E-ticket ${input.registrationNumber} telah terbit`,
      html: `<h1>E-ticket PIN 11 telah terbit</h1><p>Halo ${escapeHtml(input.fullName)}, pembayaranmu telah disetujui.</p><p>Buka portal peserta menggunakan nomor <strong>${input.registrationNumber}</strong> dan kode akses yang kamu simpan untuk melihat QR tiket.</p><p><a href="${appUrl}/status">Buka e-ticket</a></p>`,
    }),
  });
  return { sent: response.ok };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character);
}
