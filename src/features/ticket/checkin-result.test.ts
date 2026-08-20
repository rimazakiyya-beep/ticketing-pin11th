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
  assert.deepEqual(mapCheckinResult(null, 'permission denied: not_authorized'), { kind: "unauthorized" });
});

test("error jaringan dibedakan dari kode invalid", () => {
  assert.deepEqual(mapCheckinResult(null, "TypeError: fetch failed"), { kind: "network" });
  assert.deepEqual(mapCheckinResult(undefined), { kind: "network" });
});
