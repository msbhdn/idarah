# Arsitektur Sistem - Idarah

> Dokumen ini adalah _**living document**_ yang mencatat kondisi dan rancangan teknis sistem **Idarah**. Perbarui dokumen ini setiap kali terjadi perubahan arsitektur, skema database, pola keamanan, struktur direktori, atau peta routing.
>
> Untuk spesifikasi produk, aturan bisnis, matriks hak akses (RBAC), detail fungsional 4 modul, dan roadmap implementasi, lihat [SPEC.md](./SPEC.md).

---

## 1. Arsitektur Multi-Tenant & Dual-Mode (Layanan Bersama vs Instalasi Mandiri)

### 1.1 Strategi Isolasi Tenant

Seluruh skema database dirancang **multi-tenant sejak hari pertama**:

- Setiap tabel domain (selain tabel identitas pengguna global) **wajib** memiliki kolom `mosque_id` yang merujuk ke `mosques.id`.
- Setiap _Server Function_, API handler, dan query Drizzle **wajib** menerima konteks tenant yang telah divalidasi (`requireMosqueAccess(context, mosqueId, permission)`) dan selalu menyertakan filter `eq(table.mosqueId, tenant.id)`.
- Akses berkas privat selalu diverifikasi terhadap `mosque_id` dan permission pengguna sebelum berkas disajikan.

### 1.2 Perilaku Teknis Berdasarkan `DEPLOYMENT_MODE`

| Aspek Teknis             | `DEPLOYMENT_MODE=self-host`                                    | `DEPLOYMENT_MODE=saas`                                                                                      |
| ------------------------ | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Resolusi Tenant          | 1 masjid default dari DB (`setup` wizard saat DB masih kosong) | Berdasarkan parameter `[slug]` pada URL                                                                     |
| Route Registrasi Masjid  | Dinonaktifkan otomatis setelah setup awal selesai              | Aktif pada route `/register` (`/` adalah landing layanan bersama)                                           |
| Route Halaman Publik     | `/`                                                            | `/[slug]`                                                                                                   |
| Route Dashboard Pengurus | `/app/*`                                                       | `/app/[slug]/*` (`/app` menampilkan pemilih masjid saat 0 atau >=2 masjid)                                  |
| Keanggotaan User         | 1 masjid default                                               | Many-to-many `mosque_members` (maks. 3 masjid aktif/akun; tambah masjid khusus `ADMIN_KETUA` atau 0 masjid) |

> **Catatan Extensibility**: Resolusi tenant dipusatkan pada `src/lib/tenant.ts`. Routing subdomain atau _custom domain_ belum diterapkan pada v1, namun dapat ditambahkan pada layer resolver ini tanpa mengubah modul domain.

### 1.3 Diagram Arsitektur Tingkat Tinggi

```mermaid
flowchart TD
    PublicUser["Jamaah / Publik (Tanpa Login)"] --> Router["TanStack Start Router (SSR & SPA)"]
    StaffUser["Pengurus DKM (Terautentikasi)"] --> Router

    Router --> TenantResolver["Tenant & Mode Resolver (DEPLOYMENT_MODE: saas / self-host)"]
    TenantResolver --> PublicRoutes["Route Publik: / atau /[slug]"]
    TenantResolver --> AppRoutes["Route Internal: /app/* atau /app/[slug]/*"]

    AppRoutes --> AuthLayer["Better Auth (Cookie Session, Email + Password)"]
    AuthLayer --> RBACGuard["RBAC & Scope Guard (mosque_id + role + department_id)"]
    PublicRoutes --> ServerFn["TanStack Start Server Functions"]
    RBACGuard --> ServerFn

    ServerFn --> Modules["Domain Modules: Kelembagaan, Administrasi, Keuangan, Pengawasan"]
    Modules --> AuditService["Audit Log Service (Append-Only)"]
    Modules --> DrizzleORM["Drizzle ORM"]
    AuditService --> DrizzleORM
    DrizzleORM --> Postgres[("PostgreSQL")]

    Modules --> StorageAdapter["Storage Adapter (STORAGE_DRIVER: local / s3)"]
    StorageAdapter --> LocalFS["Local Filesystem (Default Instalasi Mandiri)"]
    StorageAdapter --> S3Store["S3-Compatible: R2 / MinIO / S3"]
```

---

## 2. Tech Stack & Fondasi Teknis

| Layer                | Pilihan Teknologi                                | Keterangan                                                                                                    |
| -------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Framework Full-Stack | **TanStack Start + Vite + Bun** (TypeScript)     | SSR + Server Functions + _type-safe routing_ dalam satu repositori                                            |
| Database & ORM       | **PostgreSQL + Drizzle ORM** (`drizzle-kit`)     | Relasional kuat, dukungan transaksi atomik, _bigint_ native, migrasi deklaratif                               |
| Autentikasi          | **Better Auth**                                  | Autentikasi Email + Password dengan _cookie session_ aman                                                     |
| Penyimpanan Berkas   | **Abstraksi `StorageAdapter`** (`local` / `s3`)  | Local FS ringan untuk instalasi mandiri; S3-compatible (Cloudflare R2 / MinIO / AWS S3) untuk layanan bersama |
| UI & Styling         | **Tailwind CSS + shadcn/ui**                     | Desain responsif (nyaman di desktop pengurus & mobile jamaah)                                                 |
| Validasi Input       | **Zod**                                          | Validasi skema bersama di client dan Server Functions                                                         |
| Dokumen & Ekspor     | **Generator PDF & Excel `.xlsx` kompatibel Bun** | Lihat rincian strategi di bagian 2.3                                                                          |

### 2.1 Mekanisme Auth, Onboarding, Verifikasi Email & Anti-Spam

- **Better Auth** mengelola `users`, `sessions`, `accounts`, dan `verifications` dengan _cookie session_ HTTP-only dan autentikasi Email + Kata Sandi.
- **Mode instalasi mandiri (`DEPLOYMENT_MODE=self-host`)**: `/setup`, pembuatan akun langsung, dan penerimaan tautan undangan (`/invite/[token]`) langsung aktif dengan `email_verified = true` tanpa memerlukan konfigurasi layanan email keluar.
- **Mode layanan bersama (`DEPLOYMENT_MODE=saas`) - Verifikasi Email & Staging `pending_registrations`**:
  - Pendaftaran tamu pada `/register`, penerimaan undangan oleh pengguna baru pada `/invite/[token]`, dan pembuatan akun pengurus secara langsung oleh `ADMIN_KETUA` ditahan pada tabel `pending_registrations` (enum `pending_registration_kind`: `SAAS_REGISTER`, `INVITE_ACCEPT`, `DIRECT_CREATE`; hash SHA-256 token, `password_hash` nullable khusus `DIRECT_CREATE`, TTL 1 jam, kirim ulang maks. 3x dengan jeda 60 detik) sehingga tidak mengunci slug maupun token undangan sebelum dikonfirmasi. Khusus `DIRECT_CREATE`, penyimpanan memakai plain `.insert()` tanpa `onConflictDoUpdate` agar aman lintas tenant (tidak menimpa entri tertunda milik masjid lain).
  - Halaman `/verify-email?token=...` bersifat _read-only_ (aman dari _email link scanner_); aktivasi memerlukan POST eksplisit, menampilkan form penetapan kata sandi untuk `DIRECT_CREATE` (`emailVerified = true`, `mustChangePassword = false`), mendukung pemulihan konflik slug langsung dengan cek ketersediaan debounced 500ms, dan membuat sesi Better Auth via cookie bertanda tangan HMAC-SHA256 (`src/lib/auth/session.ts`).
  - Pengiriman email menggunakan abstraksi `EmailAdapter` (`src/lib/email/`) dengan `EMAIL_DRIVER=console` (default dev/test) atau `resend` (Resend HTTP API via `fetch` native).
  - Lapisan anti-spam: field honeypot (`website`), pemblokiran domain sekali pakai (`disposable-email-domains` + `BLOCKED_EMAIL_DOMAINS`, terisolasi di bundle SSR server), verifikasi Cloudflare Turnstile opsional (`TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`), serta pembatasan laju permintaan berbasis PostgreSQL (`rate_limits`).
  - Manajemen entri `DIRECT_CREATE` tertunda oleh `ADMIN_KETUA` pada tab **Verifikasi Akun** (`PendingDirectAccountsTable`) memanggil endpoint `resendDirectAccountVerificationFn` (maks. 3x kirim ulang, jeda 60 detik, rotasi token optimistik dengan rollback dan pencatatan audit) dan `cancelDirectAccountVerificationFn`.
- Kolom tambahan `users.must_change_password` (boolean): middleware/guard mengarahkan user ke `/change-password` sebelum dapat mengakses `/app/*` apabila bernilai `true` (digunakan pada pembuatan akun langsung dan reset kata sandi oleh admin).
- **Tautan Undangan** disimpan pada `mosque_invitations` sebagai hash token (`token_hash`, bukan token mentah) dengan masa berlaku (`expires_at`) dan penanda sekali pakai (`used_at`, `used_by`).

### 2.2 Abstraksi Storage & Keamanan Berkas

Interface `StorageAdapter` menyediakan operasi standar: `put`, `getStream`, `delete`, dan `getPublicUrl` (bila aset publik).

- **`STORAGE_DRIVER=local`**: Berkas disimpan di direktori lokal terkonfigurasi (`STORAGE_LOCAL_PATH`) di luar folder statis publik.
- **`STORAGE_DRIVER=s3`**: Berkas disimpan di bucket S3-compatible (`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`).
- **Pemisahan Akses**:
  - _Berkas Privat_ (`visibility = 'PRIVATE'` - dokumen legalitas, scan surat masuk/keluar, bukti transaksi keuangan, berkas internal kegiatan): selalu diakses lewat route terproteksi (`/api/files/$id`) yang memeriksa autentikasi, keanggotaan `mosque_id`, serta permission modul terkait (untuk driver S3 dapat mengalihkan ke _short-lived signed URL_).
  - _Aset Publik_ (`visibility = 'PUBLIC'` - logo/kop masjid, foto kegiatan dengan `is_public = true`): disajikan melalui endpoint publik atau bucket/prefix publik yang tetap terisolasi per `mosque_id`.

### 2.3 Strategi Ekspor PDF & Excel (Kompatibel Bun)

- **PDF (Surat Keluar Berkop Masjid & Laporan Keuangan)**: Menggunakan `jspdf` + `jspdf-autotable` (_pure JavaScript/TypeScript_) yang ringan di runtime Bun tanpa ketergantungan pada _headless browser_ (Chromium/Puppeteer).
- **Excel (`.xlsx`)**: Menggunakan `exceljs` yang kompatibel dengan runtime Node/Bun.

### 2.4 Catatan Infrastruktur Deployment

Detail konfigurasi _deployment_ (Dockerfile, Compose, reverse proxy, CI/CD, backup otomatis, dan target hosting layanan bersama) **belum dikunci di dokumen ini** dan akan didokumentasikan setelah diputuskan.

---

## 3. Pola Keamanan, Integritas Data & Konvensi Sistem

- **Penegakan RBAC & Scope di Server**: Seluruh Server Function memanggil helper otorisasi di `src/lib/rbac.ts` (matriks lengkap mengacu pada [SPEC.md §3.3](./SPEC.md#33-matriks-permission)). Untuk role `KOORDINATOR_BIDANG`, query dan mutasi otomatis dibatasi oleh `mosque_members.department_id`.
- **Pemisahan Entitas Akses vs Struktur Organisasi**: Otorisasi selalu membaca `mosque_members.role`, bukan `committee_positions.position_title`. Perubahan struktur kepengurusan lintas periode tidak mengganggu kontrol akses maupun jejak audit.
- **Tipe Data Moneter**: Seluruh kolom nominal uang (`budget_amount`, `unit_price`, `total_price`, `amount`) wajib menggunakan PostgreSQL `bigint` dalam satuan Rupiah penuh (**dilarang menggunakan `float`/`double`**).
- **Append-Only Audit Trail**: Tabel `audit_logs` hanya ditulis melalui helper `auditService.record()` (`src/lib/audit.ts`). Tidak disediakan operasi `UPDATE` maupun `DELETE` pada API atau Server Function untuk tabel tersebut.
- **Penomoran Surat Atomik**: `correspondence_sequences` dinaikkan secara atomik per `(mosque_id, direction, year)` di dalam transaksi PostgreSQL (`INSERT ... ON CONFLICT DO UPDATE RETURNING`) guna mencegah duplikasi nomor pada request bersamaan.
- **Immutable Transaction & Period Lock**:
  - Tidak ada endpoint `DELETE` pada `financial_transactions`; pembatalan hanya mengubah `status = 'VOIDED'` dengan `void_reason`, `voided_by`, dan `voided_at` wajib terisi.
  - Sebelum operasi tulis (`INCOME`/`EXPENSE`/`TRANSFER`/edit/`VOID`) pada `financial_transactions`, server wajib memeriksa `financial_period_locks` untuk bulan dari `tx_date` dan menolak mutasi bila berstatus `LOCKED`.
- **Sanitasi Data Publik**: Query halaman publik berada di modul terpisah (`src/modules/publik/`) yang secara eksplisit hanya memilih kolom yang diizinkan oleh `mosques.public_settings` dan tidak pernah menyentuh tabel jamaah, surat, legalitas privat, `audit_logs`, maupun `audit_findings`.
- **Kuota Maksimal 3 Masjid Aktif Atomik**: Helper `lockUserAndGetActiveMemberships` (`src/lib/tenant.ts`) mengunci baris `users` dengan `FOR UPDATE` sebelum memeriksa jumlah keanggotaan aktif (`MAX_ACTIVE_MOSQUES_PER_USER = 3`, disimpan di `src/lib/mosque-quota.ts` yang bebas DB) pada penambahan masjid, penerimaan undangan, dan re-aktivasi pengurus nonaktif.
- **Rate Limiting Berbasis PostgreSQL**: `src/lib/rate-limit.ts` menyediakan kontrak `RateLimitStore` dengan implementasi bawaan `createPostgresRateLimitStore` (_fixed-window_ atomik via `INSERT ... ON CONFLICT DO UPDATE` pada tabel `rate_limits`) agar tahan restart/multi-instance dan mudah dipindahkan ke Redis nanti. Pembuatan limiter di file `createServerFn` wajib dilakukan di dalam handler agar driver `postgres` tidak masuk ke graf bundel klien.

---

## 4. Skema Database Relasional (Drizzle / PostgreSQL)

### 4.1 Diagram ER Inti

```mermaid
erDiagram
    mosques ||--o{ mosque_members : has
    users ||--o{ mosque_members : joins
    mosques ||--o{ mosque_invitations : issues

    mosques ||--o{ board_periods : defines
    mosques ||--o{ departments : organizes
    board_periods ||--o{ committee_positions : contains
    departments ||--o{ committee_positions : scopes
    mosques ||--o{ legal_documents : stores

    board_periods ||--o{ work_programs : plans
    departments ||--o{ work_programs : owns
    work_programs ||--o{ work_program_budget_items : details

    mosques ||--o{ correspondences : logs
    correspondences ||--o{ correspondence_dispositions : routes
    mosques ||--o{ households : records
    households ||--o{ congregants : groups
    congregants ||--o{ congregant_tag_links : tagged
    congregant_tags ||--o{ congregant_tag_links : categorizes
    work_programs ||--o{ activity_logs : documents

    mosques ||--o{ financial_accounts : holds
    mosques ||--o{ funds : separates
    mosques ||--o{ transaction_categories : classifies
    financial_accounts ||--o{ financial_transactions : records
    funds ||--o{ financial_transactions : allocates
    transaction_categories ||--o{ financial_transactions : labels
    work_programs ||--o{ financial_transactions : realizes
    congregants ||--o{ financial_transactions : links
    mosques ||--o{ financial_period_locks : closes

    work_programs ||--o{ program_evaluations : evaluated_by
    mosques ||--o{ audit_findings : tracks
    mosques ||--o{ audit_logs : records
    mosques ||--o{ files : owns
```

### 4.2 Daftar Tabel Utama & Constraint Kritis

> Konvensi umum: Primary key menggunakan `uuid` (default `gen_random_uuid()`); seluruh kolom waktu menggunakan `timestamptz`; seluruh nominal uang menggunakan `bigint` (satuan Rupiah penuh); setiap tabel domain memiliki kolom `mosque_id` (`NOT NULL`, FK ke `mosques.id`).

#### A. Inti Platform, Auth & Tenancy

| Tabel                                   | Kolom Kunci                                                                                                                                                                                                                                                                                                                           | Constraint / Indeks Kritis                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `users`                                 | `id`, `name`, `email`, `email_verified`, `must_change_password`, `terms_accepted_at`, `created_at`                                                                                                                                                                                                                                    | `UNIQUE(email)` (dikelola Better Auth + kolom tambahan `must_change_password`, `terms_accepted_at`) |
| `sessions`, `accounts`, `verifications` | Standar skema Better Auth                                                                                                                                                                                                                                                                                                             | Indeks pada `user_id` dan `token`                                                                   |
| `pending_registrations`                 | `id`, `kind` (`SAAS_REGISTER`/`INVITE_ACCEPT`/`DIRECT_CREATE`), `token_hash`, `email`, `name`, `password_hash` (nullable khusus `DIRECT_CREATE`), `payload` (jsonb: `PendingSaasRegisterPayload`/`PendingInviteAcceptPayload`/`PendingDirectCreatePayload`), `resend_count`, `last_sent_at`, `expires_at`, `created_at`, `updated_at` | `UNIQUE(token_hash)`, `UNIQUE(email)`, indeks `(expires_at)`                                        |
| `user_avatars`                          | `id`, `user_id`, `storage_driver`, `storage_key`, `original_name`, `mime_type`, `size_bytes`, `created_at`                                                                                                                                                                                                                            | Indeks `(user_id)`                                                                                  |
| `pending_email_changes`                 | `id`, `user_id`, `token_hash`, `new_email`, `resend_count`, `last_sent_at`, `expires_at`, `created_at`, `updated_at`                                                                                                                                                                                                                  | `UNIQUE(user_id)`, `UNIQUE(token_hash)`, indeks `(expires_at)`, `(new_email)`                       |
| `rate_limits`                           | `key`, `count`, `reset_at`                                                                                                                                                                                                                                                                                                            | `PRIMARY KEY (key)`, indeks `(reset_at)`                                                            |
| `support_comments`                      | `id`, `author_name`, `author_email` (nullable, privat), `body`, `is_visible`, `created_at`                                                                                                                                                                                                                                            | Indeks `(is_visible, created_at)`                                                                   |
| `mosques`                               | `id`, `slug`, `name`, `address`, `phone`, `email`, `logo_file_id`, `letterhead_config` (jsonb), `correspondence_format` (text), `public_settings` (jsonb: `show_fund_balances`, `show_recent_transactions`, `anonymize_donors`, `show_verification_badge`, `show_program_budget`), `is_active`, `terms_accepted_at`, `created_at`     | `UNIQUE(slug)`                                                                                      |
| `mosque_members`                        | `id`, `mosque_id`, `user_id`, `role` (enum 5 role), `department_id` (nullable, khusus `KOORDINATOR_BIDANG`), `is_active`, `joined_at`                                                                                                                                                                                                 | `UNIQUE(mosque_id, user_id)`, indeks `(mosque_id, role)`                                            |
| `mosque_invitations`                    | `id`, `mosque_id`, `token_hash`, `role`, `department_id`, `email` (nullable), `invited_by`, `expires_at`, `used_at`, `used_by`                                                                                                                                                                                                        | `UNIQUE(token_hash)`, indeks `(mosque_id, expires_at)`                                              |
| `files`                                 | `id`, `mosque_id`, `storage_driver`, `storage_key`, `original_name`, `mime_type`, `size_bytes`, `visibility` (`PRIVATE`/`PUBLIC`), `uploaded_by`, `created_at`                                                                                                                                                                        | Indeks `(mosque_id, visibility)`                                                                    |

#### B. Modul 1 - Perencanaan & Kelembagaan

| Tabel                       | Kolom Kunci                                                                                                                                                                                                                                                                           | Constraint / Indeks Kritis                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `board_periods`             | `id`, `mosque_id`, `name`, `start_date`, `end_date`, `status` (`DRAFT`/`ACTIVE`/`ARCHIVED`), `decree_document_id` (nullable)                                                                                                                                                          | Partial unique index: `UNIQUE(mosque_id) WHERE status = 'ACTIVE'`           |
| `departments`               | `id`, `mosque_id`, `name`, `code`, `description`, `tupoksi` (text), `sort_order`, `is_active`                                                                                                                                                                                         | `UNIQUE(mosque_id, name)`                                                   |
| `committee_positions`       | `id`, `mosque_id`, `board_period_id`, `department_id` (nullable), `user_id` (nullable), `full_name`, `position_title`, `phone`, `is_public`, `sort_order`                                                                                                                             | Indeks `(mosque_id, board_period_id)`                                       |
| `legal_documents`           | `id`, `mosque_id`, `category`, `title`, `document_number`, `issuer`, `issued_at`, `expires_at` (nullable), `file_id`, `notes`, `created_by`                                                                                                                                           | Indeks `(mosque_id, expires_at)` untuk query pengingat                      |
| `work_programs`             | `id`, `mosque_id`, `board_period_id`, `department_id`, `title`, `description`, `target_output`, `start_date`, `end_date`, `budget_amount` (`bigint`), `progress_pct` (`smallint`), `status`, `submitted_at`, `approved_by`, `approved_at`, `revision_note`, `is_public`, `created_by` | Indeks `(mosque_id, board_period_id, status)`, `(mosque_id, department_id)` |
| `work_program_budget_items` | `id`, `mosque_id`, `work_program_id`, `label`, `quantity`, `unit`, `unit_price` (`bigint`), `total_price` (`bigint`), `notes`                                                                                                                                                         | Indeks `(work_program_id)`                                                  |

#### C. Modul 2 - Administrasi & Arsip

| Tabel                         | Kolom Kunci                                                                                                                                                                                                                                                                  | Constraint / Indeks Kritis                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `correspondence_sequences`    | `mosque_id`, `direction` (`INCOMING`/`OUTGOING`), `year` (`int`), `last_seq` (`int`)                                                                                                                                                                                         | `PRIMARY KEY (mosque_id, direction, year)` (counter atomik)                                 |
| `correspondences`             | `id`, `mosque_id`, `direction`, `letter_number`, `letter_date`, `received_or_sent_date`, `classification_code`, `subject`, `sender_or_recipient`, `priority`, `summary`, `status`, `template_id` (nullable), `body_content` (text/jsonb), `file_id` (nullable), `created_by` | `UNIQUE(mosque_id, direction, letter_number)`, indeks `(mosque_id, direction, letter_date)` |
| `correspondence_dispositions` | `id`, `mosque_id`, `correspondence_id`, `to_department_id` (nullable), `to_user_id` (nullable), `instruction`, `status` (`PENDING`/`IN_PROGRESS`/`DONE`), `completion_note`, `due_date`, `created_by`, `completed_at`                                                        | Indeks `(mosque_id, status)`                                                                |
| `letter_templates`            | `id`, `mosque_id`, `name`, `classification_code`, `body_template` (text), `signer_name`, `signer_title`, `is_active`                                                                                                                                                         | Indeks `(mosque_id)`                                                                        |
| `households`                  | `id`, `mosque_id`, `head_name`, `address`, `rt`, `rw`, `phone`, `notes`, `is_active`                                                                                                                                                                                         | Indeks `(mosque_id, rt, rw)`                                                                |
| `congregants`                 | `id`, `mosque_id`, `household_id` (nullable), `full_name`, `gender`, `birth_date` (nullable), `phone`, `family_role`, `notes`, `is_active`                                                                                                                                   | Indeks `(mosque_id, household_id)`, `(mosque_id, full_name)`                                |
| `congregant_tags`             | `id`, `mosque_id`, `name`, `color`                                                                                                                                                                                                                                           | `UNIQUE(mosque_id, name)`                                                                   |
| `congregant_tag_links`        | `mosque_id`, `congregant_id`, `tag_id`                                                                                                                                                                                                                                       | `PRIMARY KEY (congregant_id, tag_id)`                                                       |
| `activity_logs`               | `id`, `mosque_id`, `work_program_id` (nullable), `department_id` (nullable), `title`, `event_date`, `location`, `summary_notes`, `attendee_count`, `is_public`, `created_by`                                                                                                 | Indeks `(mosque_id, event_date)`, `(mosque_id, is_public)`                                  |
| `activity_media`              | `id`, `mosque_id`, `activity_log_id`, `file_id`, `caption`, `sort_order`                                                                                                                                                                                                     | Indeks `(activity_log_id)`                                                                  |

#### D. Modul 3 - Keuangan

| Tabel                    | Kolom Kunci                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Constraint / Indeks Kritis                                                                                                                                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `financial_accounts`     | `id`, `mosque_id`, `name`, `account_type` (`CASH`/`BANK`/`EWALLET`), `account_number`, `account_holder`, `is_active` (saldo awal dicatat melalui transaksi `INCOME` dengan kategori `"Saldo Awal"`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `UNIQUE(mosque_id, name)`                                                                                                                                                                                                                                                                       |
| `financial_tx_sequences` | `mosque_id`, `year` (`int`), `last_seq` (`int`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `PRIMARY KEY (mosque_id, year)` (penomoran `TX-YYYY-NNNN` atomik)                                                                                                                                                                                                                               |
| `funds`                  | `id`, `mosque_id`, `name`, `restriction_type` (`UNRESTRICTED`/`RESTRICTED`), `description`, `is_active`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `UNIQUE(mosque_id, name)`                                                                                                                                                                                                                                                                       |
| `transaction_categories` | `id`, `mosque_id`, `type` (`INCOME`/`EXPENSE`), `name`, `is_default`, `is_active`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `UNIQUE(mosque_id, type, name)`                                                                                                                                                                                                                                                                 |
| `financial_transactions` | `id`, `mosque_id`, `tx_number`, `type` (`INCOME`/`EXPENSE`/`TRANSFER`), `tx_date`, `account_id`, `destination_account_id` (nullable, khusus `TRANSFER`), `fund_id`, `destination_fund_id` (nullable, khusus `TRANSFER`), `category_id` (nullable untuk `TRANSFER`), `amount` (`bigint`, `CHECK > 0`), `description`, `work_program_id` (nullable), `counterparty_name`, `attachment_file_id`, `status` (`POSTED`/`VOIDED`), `void_reason`, `voided_by`, `voided_at`, `verification_status` (`UNVERIFIED`/`VERIFIED`/`NEEDS_CLARIFICATION`), `verified_by`, `verified_at`, `verification_note`, `created_by`, `created_at` (kolom `congregant_id` / `household_id` dijadwalkan pada Fase 3) | `UNIQUE(mosque_id, tx_number)`, indeks `(mosque_id, tx_date)`, `(mosque_id, fund_id, status)`, `(mosque_id, destination_fund_id, status)`, `(mosque_id, account_id, status)`, `(mosque_id, destination_account_id, status)`, `(mosque_id, work_program_id)`, `(mosque_id, verification_status)` |
| `financial_period_locks` | `id`, `mosque_id`, `year` (`int`), `month` (`int`), `status` (`LOCKED`/`UNLOCKED`), `summary_snapshot` (jsonb), `locked_by`, `locked_at`, `unlocked_by`, `unlocked_at`, `unlock_reason`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `UNIQUE(mosque_id, year, month)`                                                                                                                                                                                                                                                                |

#### E. Modul 4 - Pengawasan & Evaluasi

| Tabel                 | Kolom Kunci                                                                                                                                                                                                                                                                                                                                                                 | Constraint / Indeks Kritis                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `program_evaluations` | `id`, `mosque_id`, `work_program_id`, `evaluator_id`, `compliance_status` (`COMPLIANT`/`NEEDS_IMPROVEMENT`/`NON_COMPLIANT`), `findings_summary`, `recommendations`, `evaluated_at`                                                                                                                                                                                          | Indeks `(mosque_id, work_program_id)`                                                          |
| `audit_findings`      | `id`, `mosque_id`, `title`, `description`, `severity` (`LOW`/`MEDIUM`/`HIGH`), `source_type` (`TRANSACTION`/`WORK_PROGRAM`/`CORRESPONDENCE`/`LEGAL_DOCUMENT`/`GENERAL`), `source_id` (nullable), `status` (`OPEN`/`IN_PROGRESS`/`RESOLVED`/`CLOSED`), `assigned_to` (nullable), `resolution_note`, `resolution_file_id`, `created_by`, `closed_by`, `closed_at`, `due_date` | Indeks `(mosque_id, status, severity)`, `(mosque_id, source_type, source_id)`                  |
| `audit_logs`          | `id`, `mosque_id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `before_data` (jsonb), `after_data` (jsonb), `reason`, `created_at`                                                                                                                                                                                                                               | Indeks `(mosque_id, created_at DESC)`, `(mosque_id, entity_type, entity_id)` - **append-only** |

---

## 5. Struktur Direktori & Peta Routing (TanStack Start)

### 5.1 Struktur Proyek yang Direkomendasikan

```text
idarah/
├── docs/
│   ├── ARCHITECTURE.md            # Living document arsitektur teknis sistem
│   └── SPEC.md                    # Spesifikasi produk, fitur, RBAC, & roadmap
├── drizzle/                       # File migrasi SQL dari drizzle-kit
├── src/
│   ├── db/
│   │   ├── index.ts               # Koneksi PostgreSQL & instance Drizzle
│   │   ├── schema/                # Skema per domain (core, kelembagaan, administrasi, keuangan, pengawasan)
│   │   └── seed.ts                # Preset awal kategori, pos dana ISAK 35, & tag jamaah
│   ├── lib/
│   │   ├── env.ts                 # Validasi env (DEPLOYMENT_MODE, STORAGE_DRIVER, EMAIL_DRIVER, TURNSTILE_*, DATABASE_URL, dll.)
│   │   ├── tenant.ts              # Resolusi tenant dual-mode, requireMosqueAccess, & lockUserAndGetActiveMemberships
│   │   ├── mosque-quota.ts        # Konstanta & helper kuota masjid bebas DB (aman diimpor klien)
│   │   ├── rate-limit.ts          # RateLimitStore (PostgreSQL + memory) & extractClientIp
│   │   ├── anti-spam.ts           # Deteksi disposable email & verifikasi Cloudflare Turnstile
│   │   ├── rbac.ts                # Matriks permission & scope guard department_id
│   │   ├── auth/                  # Better Auth, kredensial/hash, & session cookie signer HMAC-SHA256
│   │   ├── email/                 # Interface EmailAdapter (console & Resend HTTP API) + template verifikasi
│   │   ├── storage/               # Interface StorageAdapter + implementasi local & s3
│   │   ├── audit.ts               # Helper append-only auditService.record()
│   │   ├── format.ts              # Helper formatDate, formatRupiah, formatFileSize
│   │   ├── sidebar-cookie.ts      # Parser cookie sidebar_state untuk SSR defaultOpen
│   │   ├── pdf/                   # Generator PDF laporan keuangan & surat berkop (jspdf + jspdf-autotable)
│   │   └── excel/                 # Generator laporan .xlsx (exceljs)
│   ├── hooks/
│   │   ├── use-mobile.ts          # Hook breakpoint mobile untuk shadcn Sidebar
│   │   └── use-server-action.ts   # Hook state busy, error, dan router.invalidate()
│   ├── modules/
│   │   ├── onboarding/            # Registrasi layanan bersama, verifikasi email, use-slug-availability, & verification-service
│   │   ├── pengurus/              # Manajemen pengurus & undangan (komponen modular, schemas.ts, server.ts)
│   │   ├── kelembagaan/           # Modul 1: schemas.ts, server.ts, rules.ts, & subfolder proker/, struktur/, legalitas/, periode/
│   │   ├── administrasi/          # Modul 2 (subfolder per sub-fitur, schemas.ts, server.ts)
│   │   ├── keuangan/              # Modul 3 (subfolder per sub-fitur, schemas.ts, server.ts)
│   │   ├── pengawasan/            # Modul 4 (subfolder per sub-fitur, schemas.ts, server.ts)
│   │   ├── pengaturan/            # Profil masjid, preferensi publikasi & privasi (schemas.ts, server.ts)
│   │   ├── profil/                # Profil akun pengguna: foto avatar, nama, ubah email & kata sandi (schemas.ts, server.ts)
│   │   └── publik/                # Halaman Publik masjid, landing/, legal/, tentang/, & editorial/
│   ├── components/
│   │   ├── turnstile-widget.tsx   # Widget Cloudflare Turnstile opsional
│   │   ├── ui/                    # Komponen shadcn/ui (base-vega / @base-ui/react, termasuk field, separator, checkbox, sidebar, dropdown-menu)
│   │   └── layout/                # DashboardShell, AppSidebar (shadcn Sidebar RBAC-aware), PublicChrome
│   ├── types/                     # Definisi interface per modul (kelembagaan, pengurus, disposable-email-domains)
│   ├── routes/                    # File-based routing TanStack Start
│   │   ├── __root.tsx
│   │   ├── index.tsx              # Public Masjid (instalasi mandiri) atau Landing (layanan bersama)
│   │   ├── register.tsx           # Daftar masjid tamu & tambah masjid pengguna login (khusus layanan bersama)
│   │   ├── verify-email.tsx       # Konfirmasi verifikasi email, set kata sandi DIRECT_CREATE & ganti slug bila bentrok
│   │   ├── terms.tsx, privacy.tsx # Dokumen legal platform
│   │   ├── about.tsx, donate.tsx  # Halaman tentang, dukungan, & komentar publik
│   │   ├── setup.tsx              # First-boot wizard (khusus instalasi mandiri belum diinisialisasi)
│   │   ├── login.tsx              # Masuk Email + Kata Sandi
│   │   ├── change-password.tsx    # Ganti kata sandi sementara wajib
│   │   ├── invite.$token.tsx      # Penerimaan tautan undangan pengurus
│   │   ├── $slug.tsx              # Halaman Publik Transparan per masjid (layanan bersama)
│   │   ├── app/                   # Pemilih masjid (/app, layanan bersama) & workspace pengurus
│   │   └── api/                   # Better Auth handler, proxy berkas (/api/files/$id), & ekspor keuangan (/api/keuangan/export)
│   ├── router.tsx
│   └── styles/globals.css
├── package.json
├── vite.config.ts
├── drizzle.config.ts
└── tsconfig.json
```

### 5.2 Peta URL Utama

| Fungsi                   | Mode `DEPLOYMENT_MODE=self-host`                                                                              | Mode `DEPLOYMENT_MODE=saas`                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Landing / Setup Awal     | `/setup` (hanya saat belum ada masjid)                                                                        | `/` (landing), `/register` (daftar/tambah masjid), `/verify-email`                                            |
| Halaman Platform Publik  | `/terms`, `/privacy`, `/about`, `/donate`                                                                     | `/terms`, `/privacy`, `/about`, `/donate`                                                                     |
| Halaman Publik Masjid    | `/`                                                                                                           | `/[slug]`                                                                                                     |
| Masuk & Ganti Kata Sandi | `/login`, `/change-password`                                                                                  | `/login`, `/change-password`                                                                                  |
| Terima Undangan Pengurus | `/invite/[token]`                                                                                             | `/invite/[token]`                                                                                             |
| Dashboard Utama Pengurus | `/app`                                                                                                        | `/app` (pemilih masjid dropdown), `/app/[slug]`                                                               |
| Modul 1 - Kelembagaan    | `/app/kelembagaan/{periode,struktur,legalitas,proker}`                                                        | `/app/[slug]/kelembagaan/{periode,struktur,legalitas,proker}`                                                 |
| Modul 2 - Administrasi   | `/app/administrasi/{surat,template-surat,jamaah,kegiatan}`                                                    | `/app/[slug]/administrasi/{surat,template-surat,jamaah,kegiatan}`                                             |
| Modul 3 - Keuangan       | `/app/keuangan/{transaksi,akun,dana,tutup-buku,laporan}`                                                      | `/app/[slug]/keuangan/{transaksi,akun,dana,tutup-buku,laporan}`                                               |
| Modul 4 - Pengawasan     | `/app/pengawasan/{dashboard,evaluasi,temuan,audit-log}`                                                       | `/app/[slug]/pengawasan/{dashboard,evaluasi,temuan,audit-log}`                                                |
| Pengaturan & Pengurus    | `/app/pengaturan/{profil,publikasi,pengurus}`                                                                 | `/app/[slug]/pengaturan/{profil,publikasi,pengurus}`                                                          |
| Profil Akun Pengguna     | `/app/profil`                                                                                                 | `/app/[slug]/profil`                                                                                          |
| Berkas & Ekspor          | `/api/files/[id]`, `/api/files/upload`, `/api/files/avatar`, `/api/files/avatar/[id]`, `/api/keuangan/export` | `/api/files/[id]`, `/api/files/upload`, `/api/files/avatar`, `/api/files/avatar/[id]`, `/api/keuangan/export` |

> **Catatan Implementasi Routing**: Agar komponen UI dashboard tidak diduplikasi antara `/app/*` dan `/app/[slug]/*`, seluruh halaman modul diimplementasikan sebagai komponen reusable di `src/modules/*` dan dirender oleh route wrapper tipis sesuai mode aktif.

---

## 6. Konvensi Arsitektur Frontend & React

Konvensi berikut berlaku untuk seluruh pengembangan modul UI (`onboarding`, `pengurus`, `kelembagaan`, serta modul lanjutan `administrasi`, `keuangan`, dan `pengawasan`):

1. **Pemecahan Berbasis Tanggung Jawab & Target Lunak**: Komponen `*Page.tsx` berperan sebagai orkestrator tipis yang hanya memegang state UI tingkat halaman (filter aktif, status buka/tutup dialog, dan item yang sedang diedit). Target lunak ukuran file adalah sekitar 150-300 baris per file `.tsx` berdasarkan kohesi (tidak dipaksakan lewat rule ESLint/Oxlint `max-lines` yang kaku).
2. **Lokalisasi State & Reset Form via React `key`**: Setiap dialog/modal dan section mandiri memegang state form, state upload, serta pemanggilan aksinya sendiri. `<Dialog open={...}>` tetap ter-mount di komponen luar agar animasi tutup Base UI berjalan mulus, sementara komponen isi form di dalamnya diberi React `key` (misalnya ``key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}``) sehingga `useForm({ defaultValues })` selalu terinisialisasi bersih tanpa `useEffect` reset.
3. **Struktur Subfolder per Sub-Fitur**: Pecahan halaman diletakkan di `src/modules/<domain>/<subfeature>/` (seperti `kelembagaan/proker/`, `kelembagaan/struktur/`, `kelembagaan/legalitas/`, `kelembagaan/periode/`), atau langsung di `src/modules/<domain>/` bila domain hanya memiliki satu halaman (seperti `pengurus/`). File route di `src/routes/**` mengimpor komponen halaman secara langsung tanpa barrel file (`index.ts`).
4. **Form Management (`@tanstack/react-form` + shadcn `Field` + Shared Zod)**: Ikuti pola resmi `ui.shadcn.com/docs/forms/tanstack-form` dengan memanggil `useForm` dan `<form.Field>` secara langsung tanpa paket adapter tambahan (TanStack Form v1 mendukung Zod v4 secara native lewat Standard Schema). Gunakan primitif `FieldGroup`, `Field`, `FieldLabel`, `FieldDescription`, `FieldError` (dengan `data-invalid` dan `aria-invalid`), `Checkbox`, dan `Separator` sesuai gaya `base-vega` (`@base-ui/react`: `Select` wajib memakai prop `items` dan `<SelectGroup>`, sedangkan `Checkbox` memakai `checked` + `onCheckedChange`).
5. **Single Source of Truth Validasi (`schemas.ts`)**: Definisikan validator field dan `*FormSchema` serta schema payload server di `src/modules/<domain>/schemas.ts` (wajib client-safe: hanya mengimpor `zod` tanpa dependensi server/DB). File `server.ts` mengimpor schema tersebut dan memperluasnya dengan `.extend(...)` untuk field transport/identitas seperti `slug` dan `id`.
6. **Shared Helpers Minimalis**: Gunakan `useServerAction()` (`src/hooks/use-server-action.ts`) untuk menyeragamkan pola `busy`, `error`, dan `router.invalidate()` (kirim `{ invalidate: false }` saat navigasi atau invalidation ditangani manual, misalnya saat redirect setelah registrasi), serta gunakan `src/lib/format.ts` untuk `formatDate`, `formatRupiah`, dan `formatFileSize`.
7. **Anti Over-Splitting**: Jangan memecah markup pendek sekali pakai hanya demi memangkas jumlah baris. Pecah komponen hanya ketika memiliki tanggung jawab independen: dialog form/aksi, section sub-entitas mandiri, tabel kompleks, atau form yang dipakai ulang.
