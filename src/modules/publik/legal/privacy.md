---
title: Kebijakan Privasi
subtitle: Bagaimana Idarah mengelola, melindungi, dan membatasi visibilitas data pengurus serta jamaah.
version: 2027-01-01
---

## 1. Komitmen Privasi Amanah

Idarah berkomitmen menjaga privasi dan kerahasiaan data setiap masjid, pengurus, donatur, dan jamaah. Kami memandang data yang dipercayakan kepada platform sebagai bagian dari amanah organisasi yang harus dikelola secara tertib, terbatas sesuai kebutuhan, dan terlindungi dari akses yang tidak berwenang.

## 2. Data yang Kami Kelola

Untuk menjalankan fungsi administrasi DKM, Idarah memproses kategori data berikut:

- **Profil masjid:** nama, alamat unik (slug), alamat fisik, kontak resmi, logo, serta pengaturan publikasi halaman masjid.
- **Akun pengurus:** nama, alamat email, status verifikasi email, kata sandi ter-hash, peran DKM, status keaktifan akun, dan status undangan.
- **Pendaftaran sementara (`pending_registrations`):** nama, alamat email, hash kata sandi (opsional/kosong sebelum aktivasi akun pengurus yang dibuat langsung), hash token verifikasi, dan draf data masjid, undangan, atau akun pengurus yang dibuat langsung selama proses verifikasi email pada mode layanan bersama (maksimal 1 jam).
- **Catatan kelembagaan & keuangan:** periode kepengurusan, susunan pengurus, dokumen legalitas, program kerja, akun/dana, serta transaksi penerimaan dan pengeluaran kas.
- **Komentar & doa publik (`/donate`):** nama pengirim dan isi komentar yang ditampilkan kepada publik, serta alamat email opsional yang disimpan secara privat dan tidak pernah dipublikasikan.
- **Data teknis anti-spam & pembatasan laju:** alamat IP sementara pada tabel pembatasan laju permintaan (`rate_limits`) untuk melindungi formulir pendaftaran, verifikasi email, pengecekan slug, dan komentar publik dari spam.
- **Bukti persetujuan ketentuan:** penanda persetujuan beserta waktu persetujuan syarat dan ketentuan (`termsAcceptedAt`) saat pendaftaran masjid atau aktivasi akun pengurus.

## 3. Jaminan Data Internal-Only

Demi keamanan dan perlindungan privasi jamaah, kategori data berikut selalu disimpan sebagai data internal yang hanya dapat diakses oleh pengurus berwenang dan tidak pernah ditampilkan pada halaman publik masjid:

- Data Jamaah dan informasi kontak pribadi jamaah.
- Arsip Surat masuk, surat keluar, dan korespondensi internal.
- Dokumen Legalitas yang bersifat privat atau administratif.
- Audit Log aktivitas pengguna dan perubahan data sistem.
- Temuan Internal serta catatan pengawasan pengurus.

## 4. Kendali Transparansi oleh DKM

Setiap DKM memiliki kendali penuh atas konten yang tampil di halaman publik `/[slug]`. Pengurus dapat memilih apakah ringkasan keuangan, struktur kepengurusan aktif, program kerja, serta realisasi anggarannya ditampilkan kepada publik, termasuk menerapkan anonimisasi nama donatur (misalnya sebagai Hamba Allah) ketika diperlukan.

## 5. Penyimpanan Lokal, Keamanan, dan Tanpa Pelacak Iklan

Idarah tidak menjual data pengguna kepada pihak ketiga dan tidak memasang pelacak iklan atau skrip periklanan pihak ketiga. Penyimpanan pada peramban pengguna hanya digunakan untuk kebutuhan fungsional utama aplikasi:

- Cookie sesi autentikasi untuk menjaga status masuk pengurus secara aman.
- Cookie preferensi status bilah sisi (`sidebar_state`) untuk menjaga tampilan navigasi dashboard tetap konsisten.
- Preferensi tema tampilan antarmuka (Terang, Gelap, atau mengikuti Sistem).

Pada mode layanan bersama, platform dapat memanfaatkan layanan pihak ketiga secara terbatas untuk keamanan dan operasional utama, yaitu **Resend** (pengiriman email verifikasi akun) serta **Cloudflare Turnstile** (verifikasi anti-bot opsional pada formulir pendaftaran tamu). Layanan tersebut tidak digunakan untuk pelacakan iklan.

Seluruh komunikasi sensitif dan kata sandi dikelola menggunakan praktik keamanan standar serta isolasi data per masjid pada tingkat aplikasi.

## 6. Retensi & Penghapusan Data

Data masjid disimpan selama ruang kerja aktif digunakan untuk mendukung keberlangsungan administrasi, pelaporan keuangan tahunan, dan kebutuhan audit internal DKM. Data pendaftaran sementara yang belum diverifikasi akan kedaluwarsa otomatis setelah 1 jam dan dibersihkan secara berkala, begitu pula penghitung pembatasan laju permintaan (`rate_limits`) yang telah melewati jendela waktunya. Pengurus DKM yang berwenang dapat memperbarui, menonaktifkan publikasi, atau mengajukan pengelolaan serta penghapusan data sesuai kebijakan organisasi dan peraturan yang berlaku.

Dokumen ini merupakan draf kebijakan privasi Idarah dan dapat disesuaikan seiring penambahan fitur serta kebutuhan kepatuhan layanan.
