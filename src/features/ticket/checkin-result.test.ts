import assert from "node:assert/strict";
import test from "node:test";
import { mapCheckinResult } from "./checkin-result.ts";

test("check-in berhasil", () => {
  assert.deepEqual(
    mapCheckinResult({ result: "success", nama_lengkap: "Dina", waktu_checkin: "2026-08-20T02:00:00Z" }),
    { kind: "success", name: "Dina", at: "2026-08-20T02:00:00Z" },
  );
});

test("kode sudah dipakai check-in", () => {
  assert.deepEqual(
    mapCheckinResult({ result: "already_checked_in", nama_lengkap: "Dina", waktu_checkin: "2026-08-20T02:00:00Z" }),
    { kind: "duplicate", name: "Dina", at: "2026-08-20T02:00:00Z" },
  );
});

test("kode tidak ditemukan", () => {
  assert.deepEqual(mapCheckinResult({ result: "invalid", nama_lengkap: null, waktu_checkin: null }), { kind: "invalid" });
});

test("role bukan admin ditolak", () => {
  assert.deepEqual(mapCheckinResult(null, { message: "permission denied: not_authorized" }), { kind: "unauthorized" });
});

test("RPC belum ada di database dilaporkan sebagai backend tertinggal", () => {
  assert.deepEqual(
    mapCheckinResult(null, { code: "PGRST202", message: "Could not find the function public.checkin_peserta(kode)" }),
    { kind: "backend-outdated" },
  );
  assert.deepEqual(
    mapCheckinResult(null, { code: "42883", message: 'function public.checkin_peserta(text) does not exist' }),
    { kind: "backend-outdated" },
  );
});

test("error jaringan dibedakan dari kode invalid", () => {
  assert.deepEqual(mapCheckinResult(null, { message: "TypeError: fetch failed" }), { kind: "network" });
  assert.deepEqual(mapCheckinResult(undefined), { kind: "network" });
});

test("unauthorized diprioritaskan di atas deteksi function hilang", () => {
  assert.deepEqual(
    mapCheckinResult(null, { code: "42883", message: "not_authorized" }),
    { kind: "unauthorized" },
  );
});
