# PRD — Aplikasi Check-in Panitia PIN 11 (Simplified Scope)

| | |
|---|---|
| **Dokumen** | Product Requirements Document |
| **Produk** | PIN 11 Ticketing — Modul Check-in Panitia (versi simplifikasi) |
| **Status** | Draft |
| **Versi** | 1.1 |
| **Tanggal** | 18 Agustus 2026 |
| **Sumber referensi** | `ARCHITECTURE.md` — codebase PIN 11 Ticketing (Next.js 16 + Supabase) |

---

## 1. Ringkasan eksekutif

Codebase PIN 11 Ticketing saat ini mencakup alur lengkap: pendaftaran publik (`/daftar`), portal status & pembayaran peserta (`/status`), dashboard verifikasi pembayaran panitia, dan scanner check-in (`/panitia/scanner`). Dokumen ini mendefinisikan **versi simplifikasi** dari aplikasi tersebut yang scope-nya dipersempit menjadi satu alur tunggal: **panitia membuka aplikasi → langsung diarahkan ke halaman login → setelah berhasil login, langsung masuk ke halaman scan tiket**.

**Keputusan sumber data (v1.1):** pendaftaran peserta **tidak** memakai alur `/daftar` + `payments` + `review_payment` milik PIN 11. Pendaftaran sudah berjalan lewat pipeline terpisah: **Google Form → Google Sheet → Google Apps Script** yang men-generate kode unik & QR code per peserta, lalu mengirim QR otomatis ke email peserta (pipeline ini sudah selesai dibangun dan berjalan). Yang direuse dari codebase PIN 11 **hanya bagian login panitia** (Supabase Auth + `staff_profiles`) — bukan model data tiket/pembayarannya. Lihat §9 untuk detail data model yang dipakai.

Simplifikasi ini mempersempit *permukaan aplikasi* (routes, UI, dan sumber data) yang dibangun/di-deploy untuk kebutuhan operasional di venue saat hari acara.

---

## 2. Latar belakang & masalah

- Aplikasi PIN 11 penuh dirancang untuk menangani seluruh siklus tiket: registrasi, pembayaran, review, hingga check-in.
- Untuk kebutuhan operasional panitia **di lapangan saat hari-H**, permukaan yang relevan hanya satu: memindai/memvalidasi tiket peserta secepat mungkin di pintu masuk.
- Memberi panitia lapangan akses ke aplikasi penuh (dengan menu dashboard, verifikasi pembayaran, dsb.) menambah risiko human error (salah klik ke halaman lain) dan memperlambat proses check-in yang butuh kecepatan saat antrian mengular.
- Dibutuhkan **satu entry point** yang fokus: buka aplikasi → login → langsung scan. Tidak ada langkah/menu tambahan di antaranya.

---

## 3. Tujuan & non-tujuan

### Tujuan (Goals)
- G1: Panitia dapat login dan langsung berada di halaman scan dalam maksimal 2 langkah (buka URL → login).
- G2: Setelah login berhasil, tidak ada halaman perantara (dashboard/menu) — langsung redirect ke scanner.
- G3: Proses check-in memakai RPC baru `checkin_peserta` dengan RLS, `security definer`, pemeriksaan role `admin`, dan update atomic.
- G4: Tersedia input manual kode unik sebagai fallback saat kamera/QR tidak bisa dibaca.

### Non-tujuan (Non-Goals)
- NG1: Tidak membangun ulang alur pendaftaran peserta (`/daftar`) — tetap dari codebase existing, tidak termasuk scope aplikasi simplifikasi ini.
- NG2: Tidak membangun ulang portal status/pembayaran peserta (`/status`) — di luar scope.
- NG3: Tidak menyertakan dashboard verifikasi pembayaran (`review_payment`, daftar bukti transfer) di aplikasi ini.
- NG4: Tidak mengubah tabel, RPC, atau kebijakan RLS PIN 11 yang sudah ada. Penambahan tabel `peserta`, RPC `checkin_peserta`, dan policy yang diperlukan untuk aplikasi ini termasuk in scope.

---

## 4. Target pengguna

| Persona | Deskripsi | Kebutuhan utama |
|---|---|---|
| Admin/operator scan | Pengguna dengan role `admin` pada `staff_profiles`, memakai HP/tablet di venue | Login cepat, scan cepat, feedback jelas (valid/tidak/sudah check-in) |

Catatan: hanya role `admin` yang dapat login dan mengakses halaman scanner. Role `scanner`, `verifier`, dan role lain tidak memiliki akses ke aplikasi ini.

---

## 5. Ruang lingkup

### In scope
- Route tunggal publik: `/` → redirect otomatis ke `/login` jika belum ada sesi aktif, atau ke `/scanner` jika sudah login.
- Halaman `/login`: form email + password, autentikasi via Supabase Auth, validasi bahwa user memiliki role `admin` pada tabel `staff_profiles` — **direuse langsung dari codebase PIN 11**, dengan pembatasan role aplikasi ini.
- Halaman `/scanner`: kamera QR (`html5-qrcode`) sebagai metode utama, ditambah input manual kode unik sebagai fallback.
- Tabel baru `peserta` di Supabase project yang sama (lihat §9), berisi data hasil sync dari Google Sheet.
- SQL function baru `checkin_peserta` — validasi kode unik & catat check-in secara atomic. RPC lama `check_in_ticket` tidak digunakan oleh aplikasi ini.
- Tampilan hasil scan: berhasil / sudah check-in sebelumnya / tidak valid.
- Logout (untuk pergantian shift panitia).

### Out of scope
- Halaman pendaftaran peserta, portal status/pembayaran peserta (`/daftar`, `/status`) — sudah digantikan proses Google Form yang berjalan terpisah.
- Dashboard statistik (`dashboard_stats`), review pembayaran (`review_payment`).
- Manajemen akun panitia (pembuatan akun `staff_profiles` tetap manual via Supabase Dashboard, sesuai existing).
- Tabel `events`, `participants`, `payments`, `tickets` milik PIN 11 — **tidak dipakai** oleh aplikasi ini sama sekali (tidak dibaca maupun ditulis).
- Perubahan pada Google Form / Google Sheet / Apps Script pengirim email — pipeline itu sudah selesai dan di luar scope PRD ini.

---

## 6. User flow

**Alur data peserta (sudah berjalan, di luar scope PRD ini, dicantumkan sebagai konteks):**
```
Peserta isi Google Form
        |
        v
Data masuk ke Google Sheet, kolom Kode Unik & QR ter-generate
        |
        v
Apps Script: kirim email QR ke peserta + sync baris ke tabel `peserta`
        |
        v
Data siap divalidasi saat check-in
```

**Alur aplikasi panitia (scope PRD ini):**
```
Panitia buka URL aplikasi
        |
        v
   Ada sesi aktif? --- Tidak --> Halaman Login
        |                              |
        Ya                    Login berhasil (role admin)?
        |                              |
        v                             Ya
   Halaman Scanner  <-------------------
        |
        v
  Scan QR (kamera) ATAU input kode unik manual
        |
        v
  Panggil RPC checkin_peserta
        |
        v
  Tampilkan hasil: Berhasil / Sudah check-in / Kode tidak ditemukan
        |
        v
  Kembali siap untuk scan berikutnya (otomatis, tanpa reload manual)
```

---

## 7. Functional requirements

| ID | Requirement | Kriteria penerimaan |
|---|---|---|
| FR-1 | Root path (`/`) redirect otomatis sesuai status sesi | Belum login → `/login`; sudah login → `/scanner`. Tidak ada landing page publik. |
| FR-2 | Login hanya mengizinkan role `admin` | Login sukses di Supabase Auth TAPI tidak ada baris `staff_profiles` dengan role `admin` → sign out otomatis, tampilkan pesan "Akun tidak memiliki akses". Role `scanner`, `verifier`, dan role lain ditolak. |
| FR-3 | Setelah login sukses, redirect langsung ke `/scanner` | Tidak ada halaman/menu perantara. |
| FR-4 | Scanner aktif otomatis saat halaman dibuka | Kamera minta izin otomatis, tidak perlu klik tombol "mulai scan" terpisah. |
| FR-5 | Input manual tersedia di bawah area kamera | Field teks + tombol submit, menerima kode unik yang sama seperti hasil scan QR. |
| FR-6 | Hasil check-in ditampilkan dengan jelas dan cepat | 3 state visual berbeda (warna+teks): berhasil (hijau), sudah check-in (kuning, tampilkan waktu & nama check-in sebelumnya), kode tidak ditemukan (merah). |
| FR-6a | Data peserta di tabel `peserta` selalu sinkron dengan Google Sheet | Apps Script (existing, sudah dibangun) melakukan upsert ke tabel `peserta` setiap ada submission form baru — divalidasi dengan uji: isi form dummy, cek muncul di tabel dalam hitungan detik. |
| FR-7 | Setelah hasil ditampilkan, sistem siap menerima scan berikutnya | Tidak perlu reload halaman manual; ada jeda singkat (mis. 2 detik) sebelum kamera aktif kembali agar panitia sempat baca hasil. |
| FR-8 | Tersedia tombol logout | Panitia bisa logout untuk pergantian shift; setelah logout, redirect ke `/login`. |
| FR-9 | Middleware melindungi `/scanner` | Akses langsung ke `/scanner` tanpa sesi valid → redirect paksa ke `/login`. |

---

## 8. Non-functional requirements

| Kategori | Requirement |
|---|---|
| Performa | Hasil check-in tampil dalam < 1.5 detik setelah scan (di koneksi 4G normal). |
| Keamanan | Menggunakan mekanisme yang sudah ada: RLS, RPC `security definer`, `staff_profiles` role check. Tidak ada penambahan permukaan serangan baru. |
| Ketersediaan | Aplikasi harus tetap berfungsi walau koneksi venue tidak stabil — tampilkan pesan error jaringan yang jelas, bukan crash/hang. |
| Kompatibilitas device | Berfungsi di browser mobile (Chrome/Safari Android & iOS) karena panitia kemungkinan pakai HP pribadi. |
| Aksesibilitas UI | Teks hasil scan cukup besar untuk dibaca sekilas dalam kondisi pencahayaan venue yang bervariasi. |

---

## 9. Ketergantungan pada sistem existing & baru

Aplikasi ini memakai **campuran** antara komponen existing PIN 11 dan komponen baru, dengan pembagian yang jelas:

### Direuse dari PIN 11 (tidak diubah)
- **Auth & role admin**: Supabase Auth + tabel `staff_profiles`. Hanya akun yang memiliki role `admin` yang bisa login ke aplikasi ini. Role lain tetap dapat digunakan oleh aplikasi PIN 11 yang relevan, tetapi tidak diberi akses di sini.
- **Role helper**: `current_staff_role()`.
- **Pola middleware**: mengikuti struktur `proxy.ts` existing (refresh session), diadaptasi untuk melindungi `/scanner` alih-alih `/panitia/*`.
- **Project Supabase**: tetap satu project yang sama dengan PIN 11 (bukan project baru) — hanya menambah 1 tabel & 1 function baru (lihat di bawah).

### Baru (menggantikan model tiket PIN 11 untuk aplikasi ini)
- **Tabel `peserta`**: `kode_unik` (PK), `nama_lengkap`, `email`, `no_whatsapp`, `status_checkin`, `waktu_checkin`, `checkin_by`. Diisi lewat sync dari Google Sheet (lihat di bawah), bukan lewat `/daftar`.
- **RPC `checkin_peserta`**: function baru untuk aplikasi ini, melakukan validasi `kode_unik` dan update atomic (`UPDATE ... WHERE status_checkin = false`) supaya aman dari duplikat check-in saat 2 admin scan kode yang sama nyaris bersamaan.
- **Sumber data**: pipeline Google Form → Google Sheet → Apps Script (sudah selesai dibangun & berjalan) — Apps Script melakukan upsert ke tabel `peserta` via Supabase REST API setiap ada pendaftar baru, memakai `service_role key` (disimpan di Script Properties, bukan di kode).

### Tidak dipakai sama sekali dari PIN 11
- `participants`, `payments`, `tickets`, `check_ins` — tabel-tabel ini tetap ada di database (dipakai fitur PIN 11 yang lain kalau masih berjalan), tapi aplikasi check-in versi simplifikasi ini tidak membaca maupun menulis ke sana.
- RPC `register_participant`, `submit_payment_proof`, `review_payment`, `dashboard_stats`, `check_in_ticket`.

Keputusan deployment masih diperlukan: aplikasi ini dapat menjadi **build/route terpisah dalam project Next.js yang sama** atau **deployment Vercel terpisah** yang hanya berisi `/login` dan `/scanner`, dengan Supabase project yang sama. Pilihan ini tidak mengubah aturan akses: hanya role `admin` yang boleh memakai aplikasi scanner.

---

## 10. Keamanan

- Role check tetap di server (bukan hanya menyembunyikan menu di UI) — hanya user dengan role `admin` yang boleh mengakses `/scanner`.
- Kode QR divalidasi oleh RPC `checkin_peserta`; client tidak membaca tabel `peserta` secara langsung untuk menentukan valid atau tidaknya kode.
- Satu-satunya halaman yang dapat diakses tanpa autentikasi adalah `/login`. Route `/scanner` wajib memiliki sesi valid dan role `admin`.

---

## 11. Metrik keberhasilan

- Waktu dari "buka aplikasi" sampai "siap scan pertama" < 10 detik (termasuk login).
- 0 insiden panitia salah masuk ke halaman selain scanner selama hari acara.
- Tidak ada check-in ganda yang lolos (duplikat) — tervalidasi lewat update atomic pada RPC `checkin_peserta`.

---

## 12. Asumsi & pertanyaan terbuka

| # | Asumsi/Pertanyaan | Status |
|---|---|---|
| A0 | Sumber data peserta: tabel `peserta` baru (bukan `participants`/`tickets` PIN 11), diisi via sync dari Google Sheet; login menggunakan `staff_profiles` PIN 11. | **Resolved** — dikonfirmasi pengguna. |
| A1 | Input manual kode unik tersedia di bawah scanner kamera sebagai fallback. | **Resolved** — dikonfirmasi pengguna. |
| A2 | Hanya role `admin` yang dapat login dan mengakses scanner; setelah login langsung diarahkan ke `/scanner`. | **Resolved** — dikonfirmasi pengguna. |
| A3 | Deployment menjadi route/build dalam project Next.js yang sama atau deployment Vercel terpisah. | **Open** — perlu keputusan teknis sebelum deployment. |
| A4 | Pembuatan akun admin tetap manual via Supabase Dashboard; tidak ada UI manajemen akun di aplikasi ini. | **Resolved** — mengikuti pola existing. |

---

## 13. Milestone (usulan)

| Tahap | Deliverable |
|---|---|
| M1 | Route `/login` + `/scanner` dibangun (reuse auth dan komponen kamera scanner yang relevan, tanpa memakai model data `tickets`) |
| M2 | Middleware `/` redirect logic + proteksi `/scanner` |
| M3 | QA: uji skenario di §7 (FR-1 s/d FR-9) + checklist race-condition check-in |
| M4 | Deploy ke Vercel setelah keputusan deployment A3 |
| M5 | Uji coba lapangan dengan akun panitia sungguhan sebelum hari-H |

---

## 15. Prosedur deploy (mencegah mismatch frontend-backend)

Migration Supabase tidak otomatis berjalan saat Vercel deploy. Urutan berikut wajib diikuti agar frontend tidak pernah live mendahului backend yang dibutuhkannya.

### Urutan wajib

| Langkah | Tindakan | Verifikasi |
|---|---|---|
| 1 | Jalankan migration `202608180001_create_peserta_checkin.sql` di Supabase | `select routine_name from information_schema.routines where routine_schema='public' and routine_name='checkin_peserta';` mengembalikan 1 baris |
| 2 | Pastikan tabel `peserta` terisi dari Google Sheet | `select count(*) from public.peserta;` > 0 |
| 3 | Pastikan env Production di Vercel lengkap | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| 4 | Deploy frontend (push ke `main`) | Build Vercel sukses |
| 5 | Cek endpoint kesiapan | `GET /api/health` mengembalikan `200` dengan `checkinRpc: "ready"` |
| 6 | Uji login admin + satu scan nyata | Hasil `Check-in berhasil` |

### Aturan kompatibilitas

- **Backend dulu, frontend kemudian.** Tambah tabel/RPC baru sebelum frontend yang memakainya di-deploy.
- **Additive-only saat deploy.** Jangan hapus atau ubah signature RPC yang masih dipakai deployment aktif. RPC lama (`check_in_ticket`) dibiarkan ada supaya rollback frontend tetap aman.
- **Hapus belakangan.** Pembersihan RPC/tabel lama hanya dilakukan setelah tidak ada deployment aktif yang memakainya.

### Perlindungan runtime

Bila urutan di atas dilanggar, aplikasi tidak menampilkan error mentah:

- `/scanner` menjalankan pemeriksaan kesiapan backend saat render dan menampilkan banner **"Backend belum siap"** bila RPC `checkin_peserta` belum ada.
- Hasil scan memunculkan state **"Server belum siap"** (bukan "kode tidak ditemukan") bila RPC hilang, sehingga admin tidak salah menyimpulkan barcode peserta rusak.
- `GET /api/health` melaporkan commit yang sedang live beserta status RPC untuk verifikasi pasca-deploy.

### Rollback

Deployment Vercel bersifat immutable dan berpindah secara atomic, sehingga tidak ada kondisi separuh versi lama dan separuh versi baru. Untuk kembali ke versi sebelumnya: **Deployments** → pilih deployment stabil → **Promote to Production**. Rollback frontend aman selama aturan additive-only di atas dipatuhi.

---

## 14. Out of scope — eksplisit

Untuk menghindari scope creep, hal berikut **tidak** dikerjakan sebagai bagian dari PRD ini meskipun ada di codebase PIN 11:

- `/daftar` (pendaftaran peserta)
- `/status` (portal peserta)
- Dashboard verifikasi pembayaran & statistik
- Perubahan pada tabel `events`, `participants`, `payments`, `tickets`
- Fitur email (Resend) — tidak relevan dengan alur check-in
