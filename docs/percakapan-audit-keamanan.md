# Percakapan dan Audit Keamanan Ticketing PIN11

Tanggal: 1 Agustus 2026

## Permintaan awal

Pengguna ingin melanjutkan pengerjaan website Ticketing PIN11, termasuk:

- mengganti fitur atau konten yang sudah ada;
- menambahkan fitur baru;
- merevisi desain;
- menyusun daftar pekerjaan yang perlu dilakukan.

## Daftar pekerjaan lanjutan

### Prioritas wajib sebelum production

- Finalisasi tanggal, lokasi, harga, kuota, rekening, dan batas pembayaran.
- Pisahkan konfigurasi test Rp1.000 dari migration production.
- Amankan upload bukti pembayaran anonim dan cleanup file gagal.
- Perbaiki kegagalan email agar pendaftaran tetap berhasil.
- Hapus akun admin hardcoded dari migration.
- Satukan sumber data event yang saat ini tersebar di config, database, dan UI.

### Revisi fitur

- Tampilkan alasan penolakan kepada peserta.
- Tambahkan notifikasi sukses approve/reject.
- Perbaiki zona waktu WIB dan tanggal tiket yang masih hardcoded.
- Perbaiki error handling dashboard dan scanner.
- Pisahkan kode akses portal dari token QR check-in.
- Tambahkan recovery kode akses peserta.

### Penambahan fitur

- Dashboard dengan pencarian, filter, pagination, detail peserta, statistik omzet, export CSV, dan audit log.
- Pengaturan event oleh admin: harga, kuota, rekening, tanggal, serta buka/tutup pendaftaran.
- Email reminder pembayaran dan hari-H.
- Halaman kebijakan privasi, ketentuan, refund, error, loading, dan not-found.
- Opsi undo atau manual override check-in jika diperlukan.

### Revisi desain

- Terapkan logo, warna, font, poster, dan identitas resmi PIN11.
- Lengkapi landing page dengan pembicara, rundown, benefit, fasilitas, FAQ, sponsor, dan kontak.
- Buat menu mobile.
- Rapikan dashboard dan kartu pembayaran untuk layar kecil.
- Buat state desain untuk loading, kosong, error, expired, ditolak, dan pendaftaran ditutup.
- Tingkatkan aksesibilitas: focus state, label, kontras, dan screen-reader announcement.

### Pengujian

- Jalankan lint, typecheck, dan production build.
- Tambahkan pengujian alur daftar, pembayaran, approval, tiket, dan check-in.
- Uji RLS dan storage, duplikasi pembayaran/check-in, kegagalan email, kamera mobile, dan tampilan 320–360 px.

## Hasil audit keamanan

Audit dilakukan secara read-only terhadap aplikasi Next.js, Supabase RLS/RPC/Storage, alur pembayaran dan check-in, dependency, environment, serta konfigurasi deployment.

### Ringkasan

Ditemukan:

- 2 temuan Critical;
- 4 temuan High utama;
- beberapa temuan Medium dan Low;
- dependency audit: 4 High dan 1 Moderate;
- lint dan typecheck lulus;
- tidak ditemukan secret yang tracked di Git.

## Temuan Critical

### 1. Bypass otorisasi RPC

Authenticated user tanpa profil staf dapat melewati pemeriksaan role pada RPC pembayaran dan check-in karena ekspresi SQL `NULL NOT IN (...)` menghasilkan `NULL`, bukan `TRUE`. Blok penolakan tidak dijalankan.

Referensi:

- `supabase/migrations/202607300001_initial_schema.sql:109`
- `supabase/migrations/202607300002_secure_registration_workflow.sql:355`

Dampak:

- pembayaran palsu dapat disetujui;
- tiket dapat diterbitkan tanpa verifikasi panitia;
- check-in dapat dijalankan tanpa role scanner/admin.

Perbaikan yang disarankan:

- tolak role `NULL` secara eksplisit;
- periksa `auth.uid()`;
- tambahkan test untuk anon, authenticated tanpa profil, dan setiap role staf.

### 2. Migration test aktif di production

Migration menetapkan harga tiket Rp1.000 dan membuka registrasi tanpa pembatasan environment.

Referensi:

- `supabase/migrations/202607300005_enable_test_registration.sql:1`

Dampak:

- registrasi production dapat terbuka dengan harga test;
- tiket dapat terjual dengan harga salah;
- kuota event dapat terpakai sebelum waktunya.

Perbaikan yang disarankan:

- keluarkan konfigurasi test dari migration production;
- gunakan seed khusus local/staging;
- jadikan registrasi tertutup sebagai default.

## Temuan High

### 1. Anonymous storage upload

Role anonymous dapat mengunggah file tanpa membuktikan kepemilikan portal peserta.

Referensi:

- `supabase/migrations/202607300002_secure_registration_workflow.sql:60`
- `src/features/status/actions.ts:38`

Dampak:

- storage dan bandwidth dapat dibanjiri;
- biaya dapat meningkat;
- orphan file dapat menumpuk;
- cleanup aplikasi kemungkinan gagal karena anon tidak memiliki DELETE policy.

Perbaikan:

- validasi credential sebelum upload;
- gunakan signed upload URL atau trusted server upload;
- tambahkan quota, rate limit, dan cleanup job.

### 2. Registrasi dapat menghabiskan kuota

Registrasi anonymous tidak menggunakan verifikasi email, CAPTCHA, atau rate limiting. Semua peserta, termasuk yang tidak membayar atau expired, dihitung terhadap kapasitas.

Dampak:

- bot dapat menghabiskan kuota event;
- email korban dapat didaftarkan lebih dulu;
- peserta sah dapat ditolak karena event dianggap penuh.

Perbaikan:

- verifikasi email/OTP;
- gunakan reservasi sementara yang dapat kedaluwarsa;
- CAPTCHA dan distributed rate limiting;
- kapasitas hanya dihitung dari reservasi aktif atau peserta confirmed.

### 3. Role scanner dapat membaca PII peserta

Policy RLS mengizinkan seluruh staf, termasuk scanner, membaca seluruh tabel peserta.

Referensi:

- `supabase/migrations/202607300001_initial_schema.sql:92`

Data yang dapat terekspos:

- nama;
- email;
- nomor WhatsApp;
- institusi;
- nomor registrasi;
- informasi peserta lainnya.

Perbaikan:

- hapus direct SELECT untuk scanner;
- beri scanner akses hanya ke RPC check-in;
- kembalikan data minimum dari RPC.

### 4. Dependency rentan

Audit dependency menemukan 4 High dan 1 Moderate, termasuk PostCSS, Sharp, dan Brace Expansion.

Perbaikan:

- perbarui dependency induk/Next;
- regenerate lockfile;
- ulangi dependency audit, lint, typecheck, build, dan regression test.

## Temuan Medium penting

- MIME upload hanya mempercayai `file.type` dari klien: `src/features/status/actions.ts:31`.
- Tidak ada rate limiting aplikasi atau CAPTCHA.
- Token portal digunakan kembali sebagai token QR/check-in.
- Pembayaran yang selesai di batas deadline dapat ditampilkan sukses walaupun sudah expired.
- File upload gagal dikaitkan dapat menjadi orphan.
- Email tidak mempunyai timeout, retry, outbox, dan idempotency.
- Approval berulang dapat mengirim email berulang.
- Deadline pembayaran dapat dilewati setelah pembayaran ditolak.
- Belum ada CSP dan security headers.
- Cookie portal menyimpan bearer credential selama 30 hari.
- Environment production belum divalidasi secara lengkap.
- Identitas admin awal di-hardcode dalam migration universal.

## Kontrol keamanan yang sudah baik

- RLS aktif pada tabel bisnis utama.
- RPC sensitif menggunakan `SECURITY DEFINER` dengan privilege yang dibatasi.
- Token aplikasi resmi dibuat menggunakan random 256-bit.
- Database menyimpan hash token, bukan raw token.
- Cookie portal menggunakan `HttpOnly`, `SameSite=Lax`, dan `Secure` pada production.
- Bucket bukti pembayaran bersifat private.
- Signed URL bukti pembayaran hanya berlaku singkat.
- Race condition kapasitas ditangani dengan row lock.
- Duplicate check-in ditangani dengan unique constraint.
- React escaping digunakan dan tidak ditemukan `dangerouslySetInnerHTML`.
- Tidak ditemukan SQL injection.
- Tidak ditemukan secret bernilai yang tracked di Git.
- Lint dan TypeScript typecheck lulus.

## Urutan perbaikan keamanan

1. Tutup bypass otorisasi RPC.
2. Hapus migration test dari jalur production.
3. Tutup direct anonymous storage upload.
4. Batasi akses scanner terhadap data peserta.
5. Tambahkan rate limit, CAPTCHA, dan verifikasi email.
6. Perbarui dependency rentan.
7. Pisahkan token portal dan token QR.
8. Perbaiki validasi file dan cleanup orphan.
9. Tambahkan transactional email outbox dan idempotency.
10. Tambahkan CSP, security headers, monitoring, dan security tests.

## Status

Belum ada perbaikan kode yang diterapkan dalam percakapan ini. Audit dan daftar pekerjaan telah disusun untuk menjadi dasar tahap implementasi berikutnya.
