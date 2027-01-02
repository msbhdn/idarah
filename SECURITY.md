# Kebijakan Keamanan

## Versi yang didukung

| Versi                     | Didukung |
| ------------------------- | -------- |
| `main` (`0.x`, pra-rilis) | Ya       |
| Versi atau commit lama    | Tidak    |

## Melaporkan kerentanan

Jika Anda menemukan celah keamanan pada Idarah, laporkan secara privat melalui **GitHub Private Vulnerability Reporting** di:

https://github.com/msbhdn/idarah/security/advisories/new

Jangan membuka issue publik, diskusi, atau pull request yang memuat detail kerentanan. Jangan pula menyertakan data pribadi/jamaah, token, kredensial, atau data masjid nyata dalam laporan Anda.

Agar laporan dapat ditangani dengan cepat, sertakan:

- deskripsi kerentanan dan potensi dampaknya;
- langkah reproduksi atau proof of concept (PoC) yang aman;
- commit/versi dan konfigurasi yang relevan (`DEPLOYMENT_MODE`, `STORAGE_DRIVER`, `EMAIL_DRIVER`, browser);
- saran perbaikan atau mitigasi bila ada.

## Cakupan

Laporan keamanan yang paling diprioritaskan pada Idarah mencakup:

- isolasi multi-tenant `mosque_id` dan penegakan kuota maksimal 3 masjid aktif per akun;
- autentikasi Better Auth, manajemen sesi, verifikasi email (`pending_registrations`), serta lapisan anti-spam dan rate limit;
- otorisasi RBAC 5 role dan pembatasan scope `department_id`;
- akses berkas privat (`/api/files/$id`), foto avatar, serta ekspor laporan PDF dan Excel;
- integritas keuangan: pembatalan (_Void_) tanpa hapus permanen, Tutup Buku bulanan, dan `audit_logs` append-only;
- sanitasi halaman publik agar tidak membocorkan data jamaah, surat, legalitas privat, audit log, atau temuan;
- validasi input, konfigurasi environment, dan penanganan secret.

## Respons

Maintainer akan meninjau setiap laporan privat, mengonfirmasi apakah masalah dapat direproduksi, dan memberi kabar mengenai rencana perbaikan serta waktu publikasi advisory setelah perbaikan siap. Mohon tunda pengungkapan publik sampai perbaikan tersedia.

## Catatan

Lakukan pengujian keamanan secara bertanggung jawab tanpa mengganggu pengguna, layanan, atau data masjid nyata. Seluruh komunikasi selama pelaporan tetap mengikuti [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
