import "server-only";
import { createHash } from "node:crypto";

const EMAIL_TIMEOUT_MS = 5_000;

type RegistrationEmail = {
  email: string;
  fullName: string;
  registrationNumber: string;
  accessCode: string;
};

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.NEXT_PUBLIC_APP_URL);
}

export async function sendRegistrationEmail(input: RegistrationEmail) {
  return sendEmail({
    email: input.email,
    subject: `Pendaftaran ${input.registrationNumber} berhasil`,
    html: `<h1>Pendaftaran PIN 11 berhasil</h1><p>Halo ${escapeHtml(input.fullName)}, nomor pendaftaranmu adalah <strong>${escapeHtml(input.registrationNumber)}</strong>.</p><p>Kode akses: <strong>${escapeHtml(input.accessCode)}</strong></p><p>Simpan kode ini untuk membuka status dan e-ticket.</p><p><a href="${getAppUrl()}/status">Buka status pendaftaran</a></p>`,
    idempotencyKey: `registration-${input.registrationNumber}`,
  });
}

export async function sendTicketReadyEmail(input: { email: string; fullName: string; registrationNumber: string }) {
  return sendEmail({
    email: input.email,
    subject: `E-ticket ${input.registrationNumber} telah terbit`,
    html: `<h1>E-ticket PIN 11 telah terbit</h1><p>Halo ${escapeHtml(input.fullName)}, pembayaranmu telah disetujui.</p><p>Buka portal peserta menggunakan nomor <strong>${escapeHtml(input.registrationNumber)}</strong> dan kode akses yang kamu simpan untuk melihat QR tiket.</p><p><a href="${getAppUrl()}/status">Buka e-ticket</a></p>`,
    idempotencyKey: `ticket-ready-${input.registrationNumber}`,
  });
}

async function sendEmail(input: { email: string; subject: string; html: string; idempotencyKey: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { sent: false as const };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": createHash("sha256").update(input.idempotencyKey).digest("hex"),
      },
      body: JSON.stringify({ from, to: [input.email], subject: input.subject, html: input.html }),
      signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
    });
    return { sent: response.ok };
  } catch {
    return { sent: false as const };
  }
}

function getAppUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) return "http://localhost:3000";
  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" && url.hostname !== "localhost") return "http://localhost:3000";
    return url.origin;
  } catch {
    return "http://localhost:3000";
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character);
}
