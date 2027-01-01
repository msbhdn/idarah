---
title: Syarat & Ketentuan
subtitle: Ketentuan penggunaan platform administrasi DKM Idarah untuk pengurus dan masjid yang terdaftar.
version: 2027-01-01
---

## 1. Ruang Lingkup Layanan

Idarah adalah platform administrasi Dewan Kemakmuran Masjid (DKM) yang dapat dijalankan dalam dua mode operasional: layanan bersama (multi-masjid) dan instalasi mandiri pada infrastruktur masjid masing-masing.

Layanan yang disediakan saat ini mencakup serta sedang dikembangkan bertahap:

- Pengelolaan kelembagaan masjid, termasuk profil organisasi, periode kepengurusan, struktur pengurus, dokumen legalitas, dan program kerja.
- Pencatatan dan pelaporan keuangan berbasis standar ISAK 35 dengan pemisahan dana terikat dan dana tidak terikat.
- Roadmap pengembangan lanjutan mencakup modul administrasi persuratan, data jamaah, serta pengawasan internal dengan jejak audit.

## 2. Akun Pengurus & Isolasi Data Masjid

Setiap masjid yang terdaftar memiliki ruang data yang terisolasi dari masjid lain. Pengurus utama dengan peran **ADMIN_KETUA** bertanggung jawab atas pendaftaran awal, penunjukan pengurus lain melalui tautan undangan, serta peninjauan hak akses secara berkala.

- Akses operasional dibedakan ke dalam 5 peran DKM sesuai tugas dan wewenang masing-masing pengurus.
- Pada mode layanan bersama, pendaftaran masjid baru, penerimaan undangan oleh pengguna baru, maupun pembuatan akun pengurus secara langsung wajib melalui verifikasi email. Alamat email sekali pakai (_disposable email_) tidak diizinkan, serta platform menerapkan pembatasan laju permintaan dan verifikasi anti-bot opsional untuk mencegah penyalahgunaan.
- Pada mode layanan bersama, setiap akun dibatasi maksimal **3 masjid aktif** (gabungan masjid yang didaftarkan sendiri maupun yang diikuti lewat tautan undangan, termasuk saat pengaktifan kembali pengurus nonaktif). Penambahan masjid baru dari dalam aplikasi hanya tersedia bagi akun dengan peran **ADMIN_KETUA** (atau akun yang belum tergabung di masjid aktif mana pun).
- Setiap pengguna wajib menjaga kerahasiaan kata sandi, tidak membagikan akun pribadi, dan segera memperbarui kata sandi sementara saat pertama kali masuk.
- Tindakan administratif yang dilakukan melalui akun pengurus tercatat dan dianggap sah sebagai aktivitas pengurus masjid terkait.

## 3. Kebenaran Data & Amanah Keuangan

Pengurus DKM bertanggung jawab penuh atas keakuratan, kelengkapan, dan keabsahan seluruh informasi yang diinput ke dalam Idarah, termasuk transaksi penerimaan kas, pengeluaran kas, saldo awal, dan keterangan program kerja.

- Pencatatan dana wajib memisahkan antara dana terikat (yang memiliki peruntukan khusus dari donatur atau program) dan dana tidak terikat agar laporan mencerminkan kondisi amanah yang sebenarnya.
- Pengguna dilarang memasukkan data palsu, memanipulasi bukti transaksi, atau memanfaatkan platform untuk aktivitas yang melanggar hukum maupun prinsip pengelolaan masjid yang amanah.

## 4. Publikasi & Transparansi Jamaah

Idarah menyediakan halaman transparansi publik pada alamat `/[slug]` bagi masjid yang mengaktifkannya. Pengurus menentukan sendiri informasi apa yang layak ditampilkan kepada jamaah melalui pengaturan visibilitas halaman publik.

Seluruh data internal yang bersifat rahasia atau pribadi tetap berada di ruang kerja terbatas dan tidak dipublikasikan ke halaman publik masjid.

## 5. Perubahan Ketentuan & Batasan Tanggung Jawab

Dokumen ini merupakan draf syarat dan ketentuan penggunaan Idarah yang dapat diperbarui dari waktu ke waktu mengikuti perkembangan fitur, kebutuhan operasional, maupun ketentuan peraturan yang berlaku. Tanggal pembaruan terakhir selalu dicantumkan di bagian atas halaman ini.

Idarah berupaya menjaga ketersediaan dan integritas sistem secara wajar, namun tidak bertanggung jawab atas kerugian akibat kesalahan input pengurus, kelalaian menjaga kredensial akun, atau gangguan infrastruktur di luar kendali pengelola. Pada mode instalasi mandiri, keamanan server, cadangan data, dan pemeliharaan infrastruktur sepenuhnya menjadi tanggung jawab pengelola masjid terkait.
