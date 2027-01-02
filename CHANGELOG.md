# Changelog

Semua perubahan penting pada proyek ini dicatat dalam file ini.

Format mengacu pada [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan penomoran versi mengikuti [Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

### Added

- Fondasi full-stack TanStack Start, Vite, Bun, PostgreSQL, dan Drizzle ORM dengan isolasi multi-tenant (`mosque_id`) serta dukungan dual-mode (`DEPLOYMENT_MODE=saas` dan `self-host`).
- Autentikasi Better Auth (Email + Kata Sandi), _first-boot setup wizard_ (`self-host`), pendaftaran masjid dengan verifikasi email (`pending_registrations`), proteksi anti-spam (honeypot, pemblokiran disposable email, Cloudflare Turnstile opsional, dan rate limit PostgreSQL), batas maksimal 3 masjid aktif per akun, tautan undangan pengurus, serta pembuatan akun langsung dengan verifikasi email.
- Modul 1 (Perencanaan & Kelembagaan): periode kepengurusan historis, bidang & tupoksi, struktur jabatan pengurus, repositori dokumen legalitas dengan pengingat masa berlaku, serta Program Kerja & RAB dengan alur persetujuan.
- Modul 3 (Keuangan berbasis ISAK 35): akun kas/bank, pemisahan pos dana Tidak Terikat vs Terikat, kategori transaksi, pencatatan pemasukan/pengeluaran/transfer dalam `bigint` Rupiah penuh, pembatalan (_Void_) beralasan tanpa hapus permanen, verifikasi pasca-pencatatan oleh Pengawas, Tutup Buku bulanan, serta laporan & ekspor PDF dan Excel (`.xlsx`).
- Halaman Publik Transparan per masjid dengan kontrol privasi `public_settings`, halaman publik platform (`/about`, `/donate` dengan komentar dukungan, `/terms`, `/privacy`), manajemen profil akun pengguna & avatar, serta metadata SEO, JSON-LD, `robots.txt`, dan `sitemap.xml`.
- Kelengkapan repositori publik: lisensi Apache-2.0, `NOTICE`, `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.editorconfig`, template issue & PR, `FUNDING.yml`, Dependabot, dan hardening CI.

[Unreleased]: https://github.com/msbhdn/idarah/commits/main
