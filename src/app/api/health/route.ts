import { NextResponse } from "next/server";
import { checkBackendReadiness } from "@/features/ticket/backend-readiness";

export const dynamic = "force-dynamic";

/**
 * Endpoint verifikasi deploy. Dipakai setelah deployment baru untuk memastikan
 * frontend dan backend sinkron sebelum aplikasi dipakai di lapangan.
 *
 * Tidak mengembalikan data peserta maupun konfigurasi, hanya status kesiapan.
 */
export async function GET() {
  const readiness = await checkBackendReadiness();
  return NextResponse.json(
    {
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
      checkinRpc: readiness.ready ? "ready" : readiness.reason,
    },
    { status: readiness.ready ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
