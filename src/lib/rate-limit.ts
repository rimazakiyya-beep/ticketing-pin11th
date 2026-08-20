import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

export async function consumeRateLimit(scope: string, identity: string, maxRequests: number, windowSeconds: number) {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || requestHeaders.get("x-real-ip") || "unknown";
  const admin = createAdminClient();
  const keys = [
    createHash("sha256").update(`${scope}:ip:${ip}`).digest("hex"),
    createHash("sha256").update(`${scope}:identity:${identity}`).digest("hex"),
  ];
  const results = await Promise.all(keys.map((rateKey) => admin.rpc("consume_rate_limit", {
    rate_key: rateKey,
    window_seconds: windowSeconds,
    max_requests: maxRequests,
  })));
  return results.every(({ data, error }) => !error && data === true);
}
