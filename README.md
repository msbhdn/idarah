<div align="center">
  <img src="./assets/idarah-wordmark.svg" alt="Idarah" height="72" />
  <p><em>Aplikasi web administrasi Dewan Kemakmuran Masjid (DKM) untuk membantu pengurus masjid mengelola organisasi secara tertib, akuntabel, dan transparan.</em></p>

  <p>
    <a href="https://github.com/msbhdn/idarah/actions/workflows/ci.yml"><img src="https://github.com/msbhdn/idarah/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <img src="https://img.shields.io/badge/Bun-1.5-000000?style=flat-square&amp;logo=bun&amp;logoColor=white" alt="Bun" />
    <img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/TanStack_Start-React_19-FF4154?style=flat-square&amp;logo=react&amp;logoColor=white" alt="TanStack Start" />
    <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&amp;logo=postgresql&amp;logoColor=white" alt="PostgreSQL" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue?style=flat-square" alt="License" /></a>
  </p>

  <p>
    <a href="#ikhtisar">Ikhtisar</a> •
    <a href="#fitur">Fitur</a> •
    <a href="#mode-penggunaan">Mode Penggunaan</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="#arsitektur">Arsitektur</a> •
    <a href="#peran--hak-akses">Peran &amp; Hak Akses</a> •
    <a href="#memulai">Memulai</a> •
    <a href="#konfigurasi">Konfigurasi</a> •
    <a href="#testing">Testing</a> •
    <a href="#security">Security</a> •
    <a href="#kontribusi--kontak">Kontribusi &amp; Kontak</a> •
    <a href="#changelog">Changelog</a> •
    <a href="#license">License</a>
  </p>
</div>

Idarah adalah platform administrasi dan tata kelola masjid yang dirancang agar pengurus DKM dapat bekerja dengan rapi sekaligus memudahkan jamaah memantau keterbukaan keuangan serta program kerja masjid. Aplikasi ini mendukung pemisahan dana amanah berbasis prinsip **ISAK 35** dan berjalan dalam dua mode dari satu codebase yang sama: instalasi mandiri (`self-host`) untuk satu masjid atau layanan bersama multi-tenant (`saas`).

> [!NOTE]
> Idarah saat ini berstatus **pra-rilis (`0.1.0`)**. Fase 0-2 (Fondasi, Kelembagaan, Keuangan ISAK 35, dan Halaman Publik Transparan) sudah tersedia, sedangkan Fase 3 (Administrasi & Arsip) serta Fase 4 (Pengawasan & Evaluasi) masih berada pada roadmap di [`docs/SPEC.md`](docs/SPEC.md).

## Ikhtisar

Idarah dibangun di atas tiga prinsip utama:

1. **Amanah & Transparansi** - Setiap pos dana dipisahkan secara tegas antara Dana Tidak Terikat dan Dana Terikat (ISAK 35). Transaksi yang sudah tercatat tidak dihapus permanen, melainkan dibatalkan melalui _Void_ beralasan agar riwayat tetap utuh.
2. **Pemisahan Wewenang (_Segregation of Duties_)** - Pencatatan keuangan dilakukan langsung oleh Bendahara, verifikasi pasca-pencatatan dilakukan oleh Pengawas, dan persetujuan program kerja serta pembukaan kembali buku yang terkunci dikendalikan oleh Admin / Ketua.
3. **Satu Codebase Dual-Mode (`saas` & `self-host`)** - Mode `self-host` melayani satu masjid di domain sendiri, sementara mode `saas` melayani banyak masjid secara terisolasi lewat `mosque_id` dan slug URL tanpa perlu bercabang codebase.

## Fitur

### Tersedia Saat Ini (Fase 0-2)

- **Onboarding, Autentikasi & Manajemen Pengurus**
  - Dual-mode onboarding: wizard `/setup` untuk `self-host` dan registrasi `/register` untuk `saas`.
  - Verifikasi email sebelum akun aktif melalui tabel `pending_registrations`.
  - Perlindungan anti-spam pendaftaran: _honeypot_, pemblokiran domain email sekali pakai (_disposable_), Cloudflare Turnstile opsional, dan _rate limiting_ berbasis PostgreSQL.
  - Undangan pengurus lewat tautan `/invite/$token` maupun pembuatan akun langsung oleh Admin / Ketua dengan verifikasi email pada mode `saas`.
  - Batas maksimal 3 masjid aktif per akun pada mode `saas` (dikelola melalui `src/lib/mosque-quota.ts`).
  - Pengelolaan profil akun, perubahan kata sandi, perubahan email terverifikasi, dan unggah avatar.
- **Perencanaan & Kelembagaan**
  - Pengelolaan periode kepengurusan historis dan status periode aktif.
  - Pengaturan bidang beserta tugas pokok dan fungsi (tupoksi).
  - Struktur jabatan organisasi pengurus masjid (terpisah dari peran akses sistem/RBAC).
  - Arsip dokumen legalitas privat lengkap dengan pengingat masa berlaku otomatis (`VALID`, `EXPIRING_SOON`, `EXPIRED`).
  - Program kerja (Proker) & RAB beserta rincian anggaran dan alur persetujuan (`DRAFT`, `SUBMITTED`, `APPROVED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`).
- **Keuangan Berbasis ISAK 35**
  - Manajemen akun kas, bank, dan e-wallet/QRIS.
  - Pemisahan wajib antara **Dana Tidak Terikat** (`UNRESTRICTED`) dan **Dana Terikat** (`RESTRICTED`).
  - Pencatatan pemasukan, pengeluaran, dan transfer antar akun dengan nominal `bigint` Rupiah penuh (tanpa _floating-point_).
  - Koreksi tanpa hapus permanen melalui **Void** beralasan wajib.
  - Verifikasi pasca-pencatatan oleh Pengawas (`UNVERIFIED`, `VERIFIED`, `NEEDS_CLARIFICATION`).
  - **Tutup Buku Bulanan** yang menyimpan _snapshot_ saldo dan mengunci mutasi pada bulan tersebut (`LOCKED`). Pembukaan kembali hanya oleh Admin / Ketua dengan alasan tercatat di Audit Log.
  - Laporan Jumat (Mingguan), Bulanan, Tahunan, Ringkasan Pos Dana (ISAK 35), dan Realisasi RAB Proker dengan ekspor **PDF** serta **Excel `.xlsx`**.
- **Halaman Publik Transparan & SEO**
  - Halaman publik masjid yang menampilkan profil masjid, pengurus aktif, program kerja publik, dan transparansi saldo/mutasi/indikator verifikasi sesuai konfigurasi `public_settings`.
  - Data sensitif seperti identitas jamaah atau bukti kwitansi privat tidak pernah diekspos ke halaman publik.
  - Halaman platform bawaan: `/about`, `/donate` (lengkap dengan komentar dukungan), `/terms`, dan `/privacy`.
  - Metadata SEO, data terstruktur JSON-LD, `robots.txt`, dan `sitemap.xml` dinamis.

### Roadmap (Fase 3-4)

- **Administrasi & Arsip (Fase 3)** - Surat masuk/keluar dengan penomoran atomik per masjid, disposisi surat, generator PDF surat keluar berkop masjid, data jamaah _internal-only_ berbasis KK & individu dengan tag fleksibel, serta dokumentasi kegiatan.
- **Pengawasan & Evaluasi (Fase 4)** - Dashboard pengawasan lintas modul, antarmuka pembacaan Audit Log, evaluasi Program Kerja, serta pelacakan temuan dan tindak lanjut.

Rincian lengkap spesifikasi fungsional dan roadmap tersedia di [`docs/SPEC.md`](docs/SPEC.md).

## Mode Penggunaan

| Aspek                        | `DEPLOYMENT_MODE=self-host`                            | `DEPLOYMENT_MODE=saas`                                                                                        |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Jumlah masjid                | Satu masjid per instance                               | Banyak masjid (multi-tenant)                                                                                  |
| Inisialisasi awal            | Wizard `/setup` (hanya tersedia sebelum masjid dibuat) | Registrasi mandiri di `/register`                                                                             |
| Halaman publik masjid        | `/`                                                    | `/[slug]` (`/` menampilkan landing page platform)                                                             |
| Dashboard pengurus           | `/app`                                                 | `/app/[slug]`                                                                                                 |
| Verifikasi email & anti-spam | Alur setup dan undangan internal                       | Verifikasi `pending_registrations`, anti-spam, Turnstile opsional, dan kuota maksimal 3 masjid aktif per akun |

## Tech Stack

| Lapisan                | Teknologi                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| Framework Full-Stack   | TanStack Start, TanStack Router, Vite 8, Nitro, Bun 1.5, React 19, TypeScript 7             |
| UI & Form              | Tailwind CSS 4, shadcn/ui (gaya `base-vega`, `@base-ui/react`), TanStack Form, Lucide React |
| Database & ORM         | PostgreSQL 16+, Drizzle ORM, `drizzle-kit`                                                  |
| Autentikasi & Validasi | Better Auth, Zod v4                                                                         |
| Penyimpanan & Email    | `StorageAdapter` (`local` / `s3`), `EmailAdapter` (`console` / Resend)                      |
| Ekspor Dokumen         | `jspdf` + `jspdf-autotable` (PDF), `exceljs` (Excel `.xlsx`)                                |
| Kualitas Kode & Test   | `oxlint`, `oxfmt`, `tsc`, `bun test`                                                        |

## Arsitektur

```mermaid
flowchart TD
  Client["Browser (Jamaah & Pengurus DKM)"] --> Routes["TanStack Start Routes & Server Functions"]
  Routes --> Public["Halaman Publik (/ atau /[slug])"]
  Routes --> Auth["Better Auth & Verifikasi Email"]
  Routes --> Guards["Tenant & RBAC Guards (requireMosqueAccess)"]
  Guards --> Modules["Modul Domain (kelembagaan, keuangan, pengurus, pengaturan, profil)"]
  Public --> PublicMod["Sanitasi Data Publik (src/modules/publik)"]
  PublicMod --> DB["PostgreSQL (Drizzle ORM)"]
  Modules --> DB
  Modules --> Audit["Audit Log (append-only)"]
  Audit --> DB
  Modules --> Storage["StorageAdapter (Local / S3)"]
  Modules --> Email["EmailAdapter (Console / Resend)"]
  Modules --> Export["Ekspor PDF & Excel (jspdf, exceljs)"]
```

Invarian arsitektur utama:

- **Isolasi multi-tenant ketat** - Setiap data domain wajib terikat ke `mosque_id` dan dijaga oleh guard server seperti `requireMosqueAccess`.
- **Akurasi nominal uang** - Seluruh nominal transaksi dan saldo disimpan sebagai `bigint` Rupiah penuh di PostgreSQL untuk menghindari galat presisi desimal.
- **Audit Log _append-only_** - Aktivitas penting seperti perubahan peran, Void transaksi, dan pembukaan kembali Tutup Buku dicatat secara permanen ke tabel `audit_logs`.
- **Pemisahan berkas privat vs publik** - Lampiran legalitas dan bukti transaksi disajikan melalui endpoint terautentikasi `/api/files/$id` lewat `StorageAdapter`, sedangkan aset publik tetap terpisah dari berkas privat.
- **Sanitasi data publik** - Modul `src/modules/publik/` memfilter field internal dan menghormati toggle `public_settings` sebelum merender halaman jamaah.

Dokumentasi teknis lengkap tersedia di [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) dan [`docs/SPEC.md`](docs/SPEC.md).

## Peran & Hak Akses

Idarah memisahkan peran akses sistem (RBAC) dari jabatan organisasi pada struktur kepengurusan. Terdapat 5 peran sistem bawaan:

| Peran Sistem         | Ringkasan Wewenang                                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ADMIN_KETUA`        | Mengelola pengaturan masjid, pengurus & undangan, dokumen legalitas, menyetujui Program Kerja, membuka kembali Tutup Buku dengan alasan, serta melihat laporan dan Audit Log.       |
| `SEKRETARIS`         | Mengelola periode kepengurusan, dokumen legalitas, serta (pada roadmap Fase 3) surat-menyurat, data jamaah, dan dokumentasi kegiatan; melihat ringkasan keuangan.                   |
| `BENDAHARA`          | Mengelola akun kas/bank, pos dana, dan kategori; mencatat transaksi langsung (`POSTED`), melakukan Void beralasan, menjalankan Tutup Buku bulanan, dan mengekspor laporan keuangan. |
| `KOORDINATOR_BIDANG` | Mengusulkan dan memperbarui Program Kerja serta melihat transaksi dan laporan realisasi yang terbatas pada bidang yang ditugaskan.                                                  |
| `PENGAWAS`           | Akses baca lintas modul untuk pengawasan, memverifikasi transaksi pasca-pencatatan (`VERIFIED` / `NEEDS_CLARIFICATION`), mengekspor laporan, dan membaca Audit Log.                 |

Matriks izin lengkap tersedia di [`docs/SPEC.md`](docs/SPEC.md#33-matriks-permission).

## Struktur Proyek

```text
idarah/
├── .github/                  # Workflow CI, dependabot, template issue/PR, dan funding
├── assets/                   # Aset merek repositori (wordmark SVG & social preview)
├── docs/                     # Spesifikasi produk (SPEC.md) dan arsitektur (ARCHITECTURE.md)
├── drizzle/                  # File migrasi SQL dan snapshot skema Drizzle
├── public/                   # Favicon, web manifest, dan aset statis publik
├── src/
│   ├── assets/               # Aset gambar yang dibundel oleh Vite
│   ├── components/           # Komponen layout dan shadcn/ui (base-vega)
│   ├── db/                   # Koneksi Drizzle, skema tabel (src/db/schema/), dan seed default
│   ├── hooks/                # Custom hooks (mis. use-server-action, use-mobile)
│   ├── lib/                  # Auth, env, RBAC, tenant, audit, email, storage, PDF/Excel, SEO
│   ├── modules/              # Modul domain (kelembagaan, keuangan, onboarding, pengaturan, pengurus, profil, publik)
│   ├── routes/               # File-based routes TanStack Start & endpoint API
│   ├── styles/               # Konfigurasi Tailwind CSS global
│   └── types/                # Tipe TypeScript bersama
├── tests/                    # Unit test, test skema/aturan, dan integration test PostgreSQL
├── .env.example              # Contoh konfigurasi environment
├── CHANGELOG.md              # Catatan perubahan proyek
├── CODE_OF_CONDUCT.md        # Pedoman perilaku komunitas
├── CONTRIBUTING.md           # Panduan kontribusi
├── LICENSE                   # Lisensi Apache 2.0
├── NOTICE                    # Pernyataan hak cipta dan atribusi Apache 2.0
├── SECURITY.md               # Kebijakan pelaporan kerentanan keamanan
└── package.json              # Daftar dependensi dan skrip Bun
```

## Memulai

### Kebutuhan

- [Bun](https://bun.sh/) `>= 1.5`
- [PostgreSQL](https://www.postgresql.org/) `16+`

### Instalasi cepat

```bash
git clone https://github.com/msbhdn/idarah.git
cd idarah
bun install
cp .env.example .env
```

Sesuaikan nilai `DATABASE_URL` dan `BETTER_AUTH_SECRET` (minimal 32 karakter acak) di berkas `.env`, lalu jalankan migrasi database dan server pengembangan:

```bash
bun run db:migrate
bun run dev
```

Buka `http://localhost:3000` di peramban:

- Jika menggunakan `DEPLOYMENT_MODE=self-host`, buka `/setup` untuk inisialisasi masjid pertama beserta akun Admin / Ketua.
- Jika menggunakan `DEPLOYMENT_MODE=saas`, buka `/register` untuk mendaftarkan akun dan masjid baru.

Saat masjid baru dibuat (baik melalui `/setup` maupun `/register`), Idarah secara otomatis mengisi data default melalui `seedNewMosqueDefaults` (pos dana ISAK 35, kategori transaksi bawaan, tag jamaah, dan konfigurasi awal lainnya).

### Perintah penting

| Perintah              | Deskripsi                                                            |
| --------------------- | -------------------------------------------------------------------- |
| `bun run dev`         | Menjalankan server pengembangan Vite dengan runtime Bun              |
| `bun run build`       | Membangun bundle produksi ke `.output/`                              |
| `bun run start`       | Menjalankan server produksi hasil build (`.output/server/index.mjs`) |
| `bun run check`       | Menjalankan pemeriksaan penuh (`lint`, `fmt:check`, dan `typecheck`) |
| `bun run lint`        | Menjalankan linter `oxlint`                                          |
| `bun run lint:fix`    | Menjalankan `oxlint --fix` untuk perbaikan otomatis                  |
| `bun run fmt`         | Memformat kode dan dokumentasi dengan `oxfmt`                        |
| `bun run fmt:check`   | Memeriksa format kode dengan `oxfmt --check`                         |
| `bun run typecheck`   | Menjalankan pengecekan tipe TypeScript (`tsc --noEmit`)              |
| `bun test`            | Menjalankan seluruh pengujian menggunakan `bun test`                 |
| `bun run db:generate` | Menghasilkan berkas migrasi Drizzle baru dari perubahan skema        |
| `bun run db:migrate`  | Menerapkan migrasi database ke PostgreSQL                            |

## Konfigurasi

Seluruh variabel environment divalidasi secara ketat saat startup oleh [`src/lib/env.ts`](src/lib/env.ts). Contoh lengkap tersedia di [`.env.example`](.env.example).

| Variabel                | Wajib         | Default                 | Deskripsi                                                                    |
| ----------------------- | ------------- | ----------------------- | ---------------------------------------------------------------------------- |
| `DATABASE_URL`          | Ya            | -                       | String koneksi PostgreSQL                                                    |
| `DEPLOYMENT_MODE`       | Tidak         | `saas`                  | Mode aplikasi: `saas` atau `self-host`                                       |
| `BETTER_AUTH_SECRET`    | Ya            | -                       | Kunci rahasia Better Auth, minimal 32 karakter acak                          |
| `BETTER_AUTH_URL`       | Tidak         | `http://localhost:3000` | URL origin publik aplikasi untuk auth, SEO, dan tautan email                 |
| `STORAGE_DRIVER`        | Tidak         | `local`                 | Driver penyimpanan berkas: `local` atau `s3`                                 |
| `STORAGE_LOCAL_PATH`    | Saat `local`  | -                       | Direktori penyimpanan lokal (wajib bila `STORAGE_DRIVER=local`)              |
| `S3_ENDPOINT`           | Saat `s3`     | -                       | URL endpoint layanan S3-compatible (mis. Cloudflare R2, MinIO)               |
| `S3_BUCKET`             | Saat `s3`     | -                       | Nama bucket S3                                                               |
| `S3_REGION`             | Saat `s3`     | -                       | Region bucket S3                                                             |
| `S3_ACCESS_KEY_ID`      | Saat `s3`     | -                       | Access key ID untuk autentikasi S3                                           |
| `S3_SECRET_ACCESS_KEY`  | Saat `s3`     | -                       | Secret access key untuk autentikasi S3                                       |
| `EMAIL_DRIVER`          | Tidak         | `console`               | Driver pengiriman email: `console` (log dev/test) atau `resend`              |
| `RESEND_API_KEY`        | Saat `resend` | -                       | API key Resend (wajib bila `EMAIL_DRIVER=resend`)                            |
| `EMAIL_FROM`            | Saat `resend` | -                       | Alamat pengirim email (`email@domain` atau `Nama <email@domain>`)            |
| `TURNSTILE_SITE_KEY`    | Kondisional   | -                       | Site key Cloudflare Turnstile untuk anti-spam registrasi                     |
| `TURNSTILE_SECRET_KEY`  | Kondisional   | -                       | Secret key Cloudflare Turnstile untuk verifikasi server                      |
| `BLOCKED_EMAIL_DOMAINS` | Tidak         | -                       | Daftar domain email tambahan yang diblokir, dipisahkan koma                  |
| `SAWERIA_URL`           | Tidak         | -                       | URL HTTP/HTTPS opsional untuk tombol dukungan eksternal di halaman `/donate` |

> [!IMPORTANT]
> Validasi environment Idarah bersifat _fail-closed_: aplikasi akan gagal berjalan jika `BETTER_AUTH_SECRET` kurang dari 32 karakter, variabel `S3_*` tidak lengkap saat `STORAGE_DRIVER=s3`, `RESEND_API_KEY` atau `EMAIL_FROM` kosong saat `EMAIL_DRIVER=resend`, atau hanya salah satu dari pasangan `TURNSTILE_SITE_KEY` dan `TURNSTILE_SECRET_KEY` yang diisi.

## Testing

```bash
bun test
bun run check
bun run build
```

Rangkaian pengujian di direktori `tests/` mencakup dua jenis test:

- **Unit, skema & aturan domain** - Menguji validasi env, RBAC, format Rupiah/tanggal, aturan keuangan ISAK 35, laporan, ekspor PDF/Excel, sanitasi halaman publik, SEO, dan penyimpanan lokal tanpa ketergantungan database.
- **Integrasi PostgreSQL** - Menguji migrasi/seed default, klaim undangan atomik, _rate limiting_, Audit Log, _period lock_, dan isolasi tenant. Pengujian integrasi ini otomatis dilewati (`skipIf`) apabila `DATABASE_URL` tidak disetel.

## Security

Jika Anda menemukan celah keamanan, **jangan** membuka GitHub Issue publik. Laporkan secara privat melalui fitur GitHub Private Vulnerability Reporting atau mengikuti panduan resmi di [`SECURITY.md`](SECURITY.md).

## Kontribusi & Kontak

Kontribusi, laporan bug, dan usulan fitur sangat terbuka:

- **Panduan kontribusi:** [`CONTRIBUTING.md`](CONTRIBUTING.md)
- **Pedoman komunitas:** [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md)
- **Laporan bug & fitur:** [GitHub Issues](https://github.com/msbhdn/idarah/issues)
- **Kontak resmi:** [kontak@idarah.id](mailto:kontak@idarah.id)

## Changelog

Riwayat perubahan dan status pengembangan tercatat di [`CHANGELOG.md`](CHANGELOG.md).

## License

Idarah dirilis di bawah **Apache License 2.0**. Lihat berkas [`LICENSE`](LICENSE) dan [`NOTICE`](NOTICE) untuk rincian lengkap.
