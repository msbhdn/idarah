# Berkontribusi ke Idarah

Terima kasih sudah tertarik membantu mengembangkan Idarah. Panduan ini merangkum cara melaporkan masalah, menyiapkan lingkungan pengembangan, dan mengirim pull request.

## Melaporkan Issue

Sebelum membuka issue baru, cari terlebih dahulu apakah masalah atau usulan serupa sudah pernah dilaporkan di tab Issues.

Untuk laporan bug, sertakan:

- langkah reproduksi minimal yang dapat diikuti;
- hasil yang diharapkan dan hasil aktual;
- informasi environment: versi `Bun`, `PostgreSQL`, sistem operasi, browser, serta nilai `DEPLOYMENT_MODE`, `STORAGE_DRIVER`, dan `EMAIL_DRIVER`;
- log atau screenshot relevan tanpa data pribadi/jamaah, token, kata sandi, atau secret.

> [!IMPORTANT]
> Jangan melaporkan kerentanan keamanan melalui issue publik. Gunakan pelaporan privat sesuai panduan di [SECURITY.md](SECURITY.md).

## Setup Pengembangan

Pastikan `Bun` dan `PostgreSQL` sudah terpasang, lalu jalankan langkah berikut:

```bash
git clone https://github.com/msbhdn/idarah.git
cd idarah
bun install
cp .env.example .env
# sesuaikan DATABASE_URL dan BETTER_AUTH_SECRET (minimal 32 karakter)
bun run db:migrate
bun run dev
```

Seed default pos dana ISAK 35, kategori transaksi, dan tag jamaah awal berjalan otomatis saat masjid baru dibuat, sehingga Anda tidak perlu menjalankan skrip seed terpisah.

## Pull Request

- Fork repository dan buat branch baru dari `main`.
- Usahakan satu PR hanya mencakup satu perubahan yang fokus.
- Kaitkan issue yang relevan di deskripsi PR.
- Tambahkan test untuk perubahan pada logika domain, keamanan, atau aturan bisnis.
- Jalankan `bun run check`, `bun test`, dan `bun run build` sebelum membuka PR.
- Perbarui `docs/ARCHITECTURE.md`, `README.md`, atau `CHANGELOG.md` bila perubahan memengaruhi arsitektur, penggunaan, atau fitur.
- Sertakan screenshot atau GIF untuk perubahan UI.
- Jangan commit file `.env`, berkas lokal di `storage/`, atau artefak build.
- Gunakan Conventional Commits untuk pesan commit dan judul PR (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).

## Konvensi Kode

Rujuk [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) bagian 6 dan [AGENTS.md](AGENTS.md) untuk detail lengkap. Ringkasannya:

- **Backend**:
  - Gunakan `requireMosqueAccess` (`src/lib/tenant.ts`) dan filter `mosque_id` di setiap query domain.
  - Simpan nominal uang sebagai `bigint` Rupiah penuh (dilarang menggunakan `float`/`double`).
  - Tulis jejak audit melalui `auditService.record()` (`src/lib/audit.ts`, append-only).
  - Letakkan skema validasi single-source di `src/modules/<domain>/schemas.ts` (Zod-only dan aman diimpor di client).
- **Frontend**:
  - Jaga `*Page.tsx` tipis sebagai orkestrator halaman.
  - Reset form di dalam dialog menggunakan React `key` (tanpa `useEffect`).
  - Gunakan TanStack Form + komponen shadcn `Field` (gaya `base-vega` / `@base-ui/react`).
  - Manfaatkan helper bersama `useServerAction()` (`src/hooks/use-server-action.ts`) serta `formatDate`, `formatRupiah`, dan `formatFileSize` (`src/lib/format.ts`).
- **Lint dan format**: Repository ini menggunakan `oxlint` dan `oxfmt` (bukan ESLint atau Prettier). Jalankan `bun run fmt` untuk memformat kode dan `bun run check` untuk memverifikasi.

## Pengujian

```bash
bun test
bun run check
bun run build
```

Test integrasi PostgreSQL otomatis berjalan bila `DATABASE_URL` tersedia di environment dan di-skip bila tidak.

## Dokumentasi

- [README.md](README.md) - ringkasan proyek, fitur, dan konfigurasi
- [CHANGELOG.md](CHANGELOG.md) - catatan perubahan yang belum dirilis
- [docs/SPEC.md](docs/SPEC.md) - spesifikasi produk dan aturan bisnis
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - arsitektur sistem, skema database, dan konvensi frontend

## Kode Etik

Seluruh kontributor dan maintainer diharapkan mematuhi [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Lisensi

Dengan berkontribusi ke repository ini, Anda menyetujui bahwa kontribusi Anda dilisensikan di bawah [Apache License 2.0](LICENSE) dan mengikuti ketentuan pada [NOTICE](NOTICE).
