# Spesifikasi Produk & Fungsional - Idarah (v2)

> Dokumen ini mendefinisikan **apa yang dibangun** pada aplikasi **Idarah** versi 2 (`v2`): tujuan produk, ruang lingkup v2, peran & hak akses, aturan bisnis serta spesifikasi fungsional 4 modul utama dan halaman publik, hingga roadmap implementasi bertahap.
>
> Untuk arsitektur teknis, isolasi multi-tenant, tech stack, skema database, struktur direktori, dan peta routing (yang terus dirawat seiring perkembangan sistem), lihat [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 1. Ringkasan Produk & Tujuan

**Idarah** adalah aplikasi web administrasi Dewan Kemakmuran Masjid (DKM) yang dirancang untuk membantu pengurus masjid mengelola organisasi secara tertib, akuntabel, dan transparan melalui **4 modul inti terintegrasi** serta **Halaman Publik Transparan** untuk jamaah.

### 4 Modul Inti

1. **Perencanaan & Kelembagaan** - Periode kepengurusan historis, bidang & tupoksi, dokumen legalitas dengan pengingat masa berlaku, serta Program Kerja (Proker) beserta RAB dan alur persetujuan.
2. **Administrasi & Arsip** - Pencatatan surat masuk/keluar dengan penomoran otomatis, disposisi, arsip digital, generator PDF surat keluar berkop masjid, data jamaah (internal-only) berbasis KK & individu, serta dokumentasi kegiatan.
3. **Keuangan** - Buku kas multi-akun & multi-dana dengan pemisahan Dana Tidak Terikat vs Terikat (prinsip amanah **ISAK 35**), pencatatan langsung oleh Bendahara tanpa hapus permanen (_Void_ beralasan), verifikasi pasca-pencatatan oleh Pengawas, Tutup Buku bulanan, dan ekspor laporan (PDF & Excel).
4. **Pengawasan & Evaluasi** - Dashboard pengawasan lintas modul, Audit Log sistem _append-only_, evaluasi kepatuhan & amanah Program Kerja, serta pelacakan temuan & tindak lanjut.

### Halaman Publik Transparan

- Dapat diakses jamaah **tanpa login** (tidak ada portal login jamaah pada versi awal).
- Menampilkan profil masjid, struktur pengurus periode aktif, ringkasan keuangan sesuai pengaturan privasi DKM, program kerja publik, dan dokumentasi kegiatan publik.

### Prinsip Desain Produk

- **Amanah & Transparansi**: Setiap mutasi dana dan data penting tercatat di Audit Log yang tidak dapat diubah/dihapus; dana terikat (Zakat, Wakaf, Pembangunan, dll.) tidak tercampur dengan kas operasional umum.
- **Pemisahan Wewenang (_Segregation of Duties_)**: Pencatatan, persetujuan program, dan verifikasi/audit dipisahkan melalui role preset yang jelas (misal: `BENDAHARA` mencatat transaksi, `PENGAWAS` memverifikasi dan menutup temuan).
- **Ramah Operasional DKM di Indonesia**: Pada mode **instalasi mandiri**, pengurus dapat menambah anggota tanpa konfigurasi layanan email keluar (tautan undangan WhatsApp & akun kata sandi sementara). Pada mode **layanan bersama**, tautan undangan tetap tersedia dengan verifikasi email otomatis dan anti-spam untuk akun baru, sedangkan pembuatan akun pengurus secara langsung mengirim tautan verifikasi agar pengurus menetapkan kata sandi sendiri. Antarmuka buku kas dibuat mudah dipahami bendahara awam namun patuh prinsip akuntansi nirlaba ISAK 35.
- **Satu Codebase Dual-Mode**: Mendukung mode **layanan bersama** (banyak masjid dalam satu platform) dan **instalasi mandiri** (satu instalasi untuk satu masjid) agar pengelola masjid dapat memilih opsi sesuai kemampuan dan kebutuhan.

---

## 2. Model Penggunaan & Ruang Lingkup v2

### 2.1 Mode Penggunaan (Instalasi Mandiri vs Layanan Bersama)

| Aspek Pengguna           | Mode `DEPLOYMENT_MODE=self-host`                                                | Mode `DEPLOYMENT_MODE=saas`                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Jumlah Masjid            | 1 masjid default per instalasi                                                  | Banyak masjid dalam satu platform                                                                                            |
| Inisialisasi Awal        | _First-boot setup wizard_ membuat 1 masjid default + akun `ADMIN_KETUA` pertama | Halaman landing `/` & form registrasi `/register`                                                                            |
| Registrasi Masjid Baru   | Dinonaktifkan setelah setup awal selesai                                        | Aktif di `/register` (pengguna baru wajib verifikasi email; tambah masjid dari dalam app khusus `ADMIN_KETUA` atau 0 masjid) |
| Akses Halaman Publik     | Langsung di `/`                                                                 | Di `/[slug]` per masjid (+ halaman platform `/terms`, `/privacy`, `/about`, `/donate`)                                       |
| Keanggotaan Multi-Masjid | Tidak relevan (1 masjid)                                                        | Maks. **3 masjid aktif** per akun (gabungan buat sendiri & undangan, dengan role terpisah per masjid)                        |
| Verifikasi Email & Spam  | Tanpa kewajiban layanan email keluar (langsung aktif)                           | Wajib verifikasi email 1 jam untuk akun baru, blokir _disposable email_, honeypot, rate limit DB, & Turnstile opsional       |
| Billing & Langganan      | Tidak ada                                                                       | **Tidak termasuk pada v2**                                                                                                   |

### 2.2 Di Luar Cakupan v2

- Sistem paket berbayar maupun _billing_/langganan layanan bersama (kuota dasar gratis maksimal 3 masjid aktif per akun sudah termasuk pada v2).
- Routing subdomain (`[slug].domain.id`) atau _custom domain_ per masjid.
- Portal login khusus jamaah (riwayat donasi pribadi, pendaftaran kegiatan, atau kotak aspirasi).
- Fitur _self-service_ lupa kata sandi melalui email.
- Akuntansi _double-entry_ penuh (jurnal debit-kredit / buku besar / neraca).
- Pembahasan infrastruktur _deployment_ (Docker, Compose, reverse proxy, CI/CD, backup, hosting) - dijadwalkan terpisah.

### 2.3 Alur Onboarding Pengurus & Pendaftaran Masjid

1. **Pendaftaran Masjid & Akun Baru (`/register` - Mode layanan bersama)**:
   - Pengguna tamu mengisi data masjid, slug publik (dengan cek ketersediaan live debounce 500ms), data akun awal, dan wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi.
   - Sistem menyaring spam (rate limit DB per IP/email, honeypot, blokir _disposable email_, dan Cloudflare Turnstile opsional), lalu menyimpan pendaftaran sementara selama **1 jam** tanpa mengunci slug.
   - Tautan verifikasi email dikirim (dapat dikirim ulang maks. 3x dengan jeda 60 detik). Pada `/verify-email`, pengguna menekan tombol aktivasi; bila slug sudah terpakai saat menunggu, tersedia input ganti slug langsung (live check 500ms). Setelah aktif, pengguna langsung masuk ke dashboard.
   - Pengguna yang sudah login (`emailVerified = true`) dapat menambahkan masjid baru melalui menu dropdown sidebar atau `/app` pada route `/register` yang sama apabila memiliki peran `ADMIN_KETUA` (atau belum memiliki masjid aktif) dan total masjid aktif `< 3`.
2. **Tautan Undangan (_Invite Link_)**:
   - `ADMIN_KETUA` memilih role (dan bidang bila `KOORDINATOR_BIDANG`), lalu sistem membuat tautan bertoken unik bertenggat waktu (default 7 hari, rentang 1-30 hari, sekali pakai).
   - Admin menyalin tautan undangan untuk dibagikan melalui WhatsApp atau kanal komunikasi pengurus.
   - Pada mode **instalasi mandiri**, penerima tamu langsung aktif tanpa verifikasi email. Pada mode **layanan bersama**, penerima tamu baru melalui verifikasi email (token undangan tidak diklaim sebelum aktivasi dikonfirmasi), sedangkan pengguna yang sudah login dapat langsung menerima selama kuota masjid aktif `< 3` (dikecualikan bila sudah aktif di masjid tujuan).
3. **Pembuatan Akun Langsung**:
   - Pada mode **layanan bersama** (`DEPLOYMENT_MODE=saas`), `ADMIN_KETUA` mengisi nama, email, dan role (serta bidang untuk `KOORDINATOR_BIDANG`). Sistem menyimpan data sementara di `pending_registrations` (`DIRECT_CREATE`, TTL 1 jam, tanpa kata sandi sementara) dan mengirim tautan verifikasi email. Pengurus menetapkan kata sandi sendiri di `/verify-email` (`emailVerified = true`, `mustChangePassword = false`). Admin dapat mengelola daftar tertunda (Kirim Ulang maks. 3x dengan jeda 60 detik / Batalkan) pada tab **Verifikasi Akun**.
   - Pada mode **instalasi mandiri** (`DEPLOYMENT_MODE=self-host`), akun langsung dibuat dengan kata sandi sementara (`emailVerified = true`) dan pengurus **wajib mengganti kata sandi** saat masuk pertama (`/change-password`, `must_change_password = true`) sebelum dapat mengakses dashboard.
4. **Reset Kata Sandi & Pemilih Masjid (`/app`)**:
   - `ADMIN_KETUA` dapat mereset kata sandi pengurus masjidnya (yang tidak tergabung di masjid aktif lain pada mode layanan bersama) melalui generasi kata sandi sementara yang wajib diganti saat masuk berikutnya dan tercatat di Audit Log.
   - Re-aktivasi pengurus nonaktif oleh admin pada mode layanan bersama tetap memeriksa batas maksimal 3 masjid aktif.
   - Pada mode layanan bersama, `/app` menampilkan pemilih masjid berbasis dropdown (`Select`) dalam layout split autentikasi ketika pengguna memiliki `0` atau `>= 2` masjid aktif (pengguna dengan tepat `1` masjid langsung diarahkan ke `/app/[slug]`).

---

## 3. Peran Pengguna & Matriks Hak Akses (RBAC)

### 3.1 Pemisahan Role Akses vs Jabatan Organisasi

Sistem secara tegas memisahkan:

- **Role Akses Sistem**: Menentukan wewenang pengguna di dalam aplikasi (preset 5 role tetap).
- **Jabatan Organisasi**: Nama jabatan aktual di SK DKM (contoh: _Ketua Umum_, _Wakil Ketua_, _Sekretaris I_, _Bendahara II_, _Koordinator Bidang Dakwah_, _Anggota Bidang Sosial_, _Dewan Pengawas_) yang terikat pada **periode kepengurusan** tertentu dan menyimpan riwayat lintas periode.

Dengan pemisahan ini, pergantian periode kepengurusan tidak merusak jejak audit pengguna, dan setiap masjid bebas menyusun struktur jabatan unik dengan tetap memakai 5 role akses yang sederhana.

### 3.2 5 Role Preset Sistem

1. **`ADMIN_KETUA`** - Penanggung jawab utama masjid, mengelola pengaturan masjid, manajemen akun/undangan pengurus, periode kepengurusan, serta persetujuan Program Kerja.
2. **`SEKRETARIS`** - Mengelola struktur & tupoksi, dokumen legalitas, surat-menyurat & disposisi, data jamaah, serta dokumentasi kegiatan.
3. **`BENDAHARA`** - Mengelola akun kas/bank, pos dana, kategori, pencatatan transaksi (langsung tanpa approval pra-pencatatan), pembatalan (_Void_) beralasan, Tutup Buku bulanan, dan laporan keuangan.
4. **`KOORDINATOR_BIDANG`** - Mengelola draf & progres Program Kerja serta dokumentasi kegiatan **terbatas pada bidang yang ditugaskan**, serta dapat membaca data ringkas terkait bidangnya.
5. **`PENGAWAS`** - Fungsi kontrol & audit (akses baca luas lintas seluruh modul), memverifikasi transaksi keuangan pasca-pencatatan, membaca Audit Log penuh, menulis evaluasi Program Kerja, serta membuka & menutup (`CLOSED`) temuan pengawasan.

### 3.3 Matriks Permission

Keterangan: **C** = Create, **R** = Read, **U** = Update, **D/V** = Delete/Void (sesuai aturan modul), **A** = Approve/Verify/Close, **Own** = Terbatas pada bidang (`department_id`) yang ditugaskan, **-** = Tidak ada akses.

| Modul / Fitur                                 |    `ADMIN_KETUA`     |     `SEKRETARIS`     |     `BENDAHARA`      | `KOORDINATOR_BIDANG` |     `PENGAWAS`     |
| --------------------------------------------- | :------------------: | :------------------: | :------------------: | :------------------: | :----------------: |
| **Pengaturan Masjid & Publikasi**             |         R, U         |          R           |          R           |          R           |         R          |
| **Manajemen User & Link Undangan**            |      C, R, U, D      |          -           |          -           |          -           |         R          |
| **M1: Periode Kepengurusan & Bidang/Tupoksi** |      C, R, U, A      |       C, R, U        |          R           |          R           |         R          |
| **M1: Dokumen Legalitas**                     |      C, R, U, D      |       C, R, U        |          R           |          R           |         R          |
| **M1: Program Kerja & RAB**                   |       R, U, A        |          R           |          R           |    C, R, U (Own)     |         R          |
| **M2: Surat Masuk/Keluar & Template**         |   R, A (disposisi)   |       C, R, U        |          R           |   R (terdisposisi)   |         R          |
| **M2: Data Jamaah (KK & Individu)**           |          R           |      C, R, U, D      | R (tautan transaksi) |          -           |         R          |
| **M2: Dokumentasi Kegiatan**                  |         R, U         |       C, R, U        |          R           |    C, R, U (Own)     |         R          |
| **M3: Akun Kas, Pos Dana & Kategori**         |          R           |          R           |       C, R, U        |          R           |         R          |
| **M3: Transaksi Keuangan**                    |          R           |          -           |  C, R, U, V (Void)   |    R (Proker Own)    | R, A (Verifikasi)  |
| **M3: Tutup Buku Bulanan**                    |   R, A (unlock\*)    |          -           |     C, R (Tutup)     |          -           |         R          |
| **M3: Laporan & Ekspor Keuangan**             |      R (Export)      |     R (Ringkas)      |      R (Export)      |    R (Proker Own)    |     R (Export)     |
| **M4: Dashboard Pengawasan**                  |          R           |          R           |          R           |       R (Own)        |         R          |
| **M4: Audit Log Sistem**                      |          R           |          -           |          -           |          -           |         R          |
| **M4: Evaluasi Program Kerja**                |          R           |          R           |          R           |       R (Own)        |      C, R, U       |
| **M4: Temuan & Tindak Lanjut**                | R, U (tindak lanjut) | R, U (tindak lanjut) | R, U (tindak lanjut) |      R, U (Own)      | C, R, U, A (Close) |

> \*Pembukaan kembali (_unlock_) bulan yang sudah Tutup Buku oleh `ADMIN_KETUA` wajib menyertakan alasan tertulis dan selalu tercatat di Audit Log sistem. Untuk prinsip _segregation of duties_, `ADMIN_KETUA` tidak memverifikasi transaksi keuangan dan tidak menutup temuan pengawasan secara sepihak - kewenangan tersebut berada di `PENGAWAS`.

---

## 4. Spesifikasi Fungsional 4 Modul Utama & Halaman Publik

### 4.1 Modul 1 - Perencanaan & Kelembagaan

1. **Periode Kepengurusan**
   - Status periode: `DRAFT` → `ACTIVE` → `ARCHIVED`.
   - Hanya boleh ada **1 periode `ACTIVE`** per masjid pada satu waktu.
   - Data periode lama tetap tersimpan utuh sebagai arsip historis untuk perbandingan kinerja antar periode.

2. **Bidang/Seksi, Struktur Pengurus & Tupoksi**
   - Bidang dapat dibuat fleksibel sesuai kebutuhan masjid (contoh: _Idarah/Kesekretariatan_, _Imarah/Peribadatan & Dakwah_, _Riayah/Sarana & Prasarana_, _Sosial & ZISWAF_, _Remaja Masjid_).
   - Setiap bidang memiliki deskripsi dan daftar/dokumen **Tupoksi** tertulis.
   - Setiap jabatan pada struktur pengurus mencatat nama pengurus, judul jabatan, bidang (opsional untuk pengurus inti), tautan opsional ke akun sistem, kontak, dan status tampil di halaman publik.

3. **Repositori Dokumen Legalitas**
   - Kategori dokumen: `SK_DKM`, `AKTA_WAKAF`, `SERTIFIKAT_TANAH`, `IMB_PBG`, `NPWP`, `AD_ART`, `REKENING_RESMI`, `LAINNYA`.
   - Metadata: nomor dokumen, penerbit, tanggal terbit, tanggal berlaku/kedaluwarsa (opsional untuk dokumen seumur hidup), serta lampiran berkas privat.
   - **Pengingat Masa Berlaku**: Sistem menandai status dokumen secara otomatis menjadi:
     - `VALID` (berlaku > 60 hari atau tanpa batas waktu),
     - `EXPIRING_SOON` (tersisa `<= 60 hari` menuju tanggal kedaluwarsa),
     - `EXPIRED` (sudah melewati tanggal kedaluwarsa).
   - Status ini muncul sebagai indikator peringatan di Dashboard Utama dan Dashboard Pengawasan.

4. **Program Kerja (Proker) & RAB**
   - Terikat ke periode kepengurusan dan bidang.
   - Mencakup judul, deskripsi, tujuan/output, jadwal pelaksanaan (mulai-selesai), estimasi anggaran/RAB (Rupiah penuh), rincian item RAB opsional, persentase progres (`0-100`), dan flag `is_public`.
   - **Alur Persetujuan (State Machine)**:
     - `DRAFT` → `SUBMITTED` (diajukan oleh `KOORDINATOR_BIDANG` / `ADMIN_KETUA`)
     - `SUBMITTED` → `APPROVED` atau dikembalikan ke `DRAFT` dengan catatan revisi (khusus `ADMIN_KETUA`)
     - `APPROVED` → `IN_PROGRESS` → `COMPLETED`
     - `CANCELLED` (dengan alasan wajib oleh `ADMIN_KETUA`)
   - **Integrasi Keuangan**: Nilai _realisasi anggaran_ Proker dihitung langsung (agregasi) dari transaksi `EXPENSE` berstatus `POSTED` di Modul 3 yang ditautkan ke Proker terkait.

---

### 4.2 Modul 2 - Administrasi & Arsip

1. **Surat Masuk & Surat Keluar**
   - Jenis: `INCOMING` (Surat Masuk) dan `OUTGOING` (Surat Keluar).
   - **Penomoran Otomatis per Masjid**: Konfigurasi pola nomor pada pengaturan masjid (misal: `{SEQ}/DKM-{CODE}/{CLASS}/{ROMAN_MONTH}/{YEAR}`). Nomor urut dibuat otomatis per `(masjid, arah surat, tahun)` dan dijamin tidak pernah ganda.
   - Metadata: perihal, pengirim/tujuan, tanggal surat, klasifikasi/kode surat, tingkat sifat (Biasa/Penting/Rahasia), lampiran scan/PDF, dan status (`RECORDED`, `SENT`, `ARCHIVED`).
   - **Disposisi Surat**: Pengiriman arahan tindak lanjut atas surat masuk ke bidang/pengurus tertentu dengan status `PENDING → IN_PROGRESS → DONE` beserta catatan hasil tindak lanjut.
   - **Generator PDF Surat Keluar**: Template dasar berkop masjid (logo, nama, alamat, dan kontak resmi dari profil masjid), dukungan placeholder standar (`{{nomor_surat}}`, `{{tanggal}}`, `{{perihal}}`, `{{tujuan}}`, `{{isi_surat}}`, `{{penandatangan}}`, `{{jabatan}}`), dan unduhan PDF siap cetak/tanda tangan.

2. **Data Jamaah**
   - **Strictly internal-only**: Tidak pernah diekspos ke Halaman Publik.
   - Berbasis **Keluarga / KK** (kepala keluarga, alamat, wilayah **RT/RW**, nomor telepon rumah, catatan internal) dan **Individu** (terikat opsional ke KK, nama lengkap, jenis kelamin, tanggal lahir opsional, no. HP/WhatsApp, peran dalam keluarga, catatan internal).
   - Sistem **kategori/tag fleksibel** per masjid, dengan preset bawaan: `Mustahik`, `Muzakki`, `Donatur Tetap`, `Yatim`, `Dhuafa`, `Remaja Masjid`, `Marbot`, serta kemampuan menambah tag custom.
   - Dapat ditautkan secara opsional ke transaksi pemasukan (donatur) atau pengeluaran (penerima penyaluran/santunan) pada Modul 3.

3. **Dokumentasi Kegiatan**
   - Dapat ditautkan opsional ke Program Kerja dan bidang.
   - Mencakup judul kegiatan, tanggal & lokasi, berita acara/notulensi ringkas, jumlah kehadiran atau lampiran daftar hadir, galeri foto & dokumen pendukung, serta flag `is_public` (menentukan apakah foto & ringkasan kegiatan tampil di Halaman Publik).

---

### 4.3 Modul 3 - Keuangan

Prinsip utama: **Buku Kas Multi-Akun & Multi-Dana** yang mudah dipahami bendahara DKM namun mematuhi prinsip pemisahan dana amanah sesuai **ISAK 35**.

1. **Akun Kas / Bank**
   - Jenis: `CASH` (Kas Tunai/Brankas), `BANK` (Rekening Bank), `EWALLET` (QRIS/E-Wallet).
   - Menyimpan nama akun, nomor rekening/atas nama (opsional), saldo awal, dan status aktif.

2. **Pos Dana / Fund (Pemisahan ISAK 35)**
   - Klasifikasi wajib:
     - `UNRESTRICTED` (**Dana Tidak Terikat**): contoh _Kas Operasional Masjid_, _Infak Jumat_.
     - `RESTRICTED` (**Dana Terikat**): contoh _Zakat_, _Wakaf_, _Dana Pembangunan_, _Santunan Yatim & Dhuafa_, _Tabungan Qurban_.
   - Setiap transaksi pemasukan dan pengeluaran **wajib** menyebutkan Pos Dana, sehingga saldo amanah setiap pos selalu terpisah dan tidak saling bercampur.

3. **Kategori Transaksi**
   - Tipe: `INCOME` atau `EXPENSE`, dengan preset bawaan khas masjid:
     - _Pemasukan_: Infak Jumat, Infak Harian/Kotak Amal, Donasi/Transfer, Zakat Fitrah/Mal, Wakaf.
     - _Pengeluaran_: Operasional Listrik/Air/Internet, Honor Imam/Khatib/Marbot, Kebersihan & Perawatan, Kegiatan Dakwah, Penyaluran Zakat/Santunan, Pembangunan/Renovasi.

4. **Pencatatan Transaksi**
   - Tipe: `INCOME` (Pemasukan), `EXPENSE` (Pengeluaran), atau `TRANSFER` (Mutasi antar akun kas/bank, dengan peringatan khusus apabila melibatkan perpindahan dari pos `RESTRICTED` ke `UNRESTRICTED` serta catatan wajib).
   - **Pencatatan Langsung Tanpa Approval Pra-Pencatatan**: `BENDAHARA` langsung mencatat transaksi dengan status `POSTED`. Tidak ada alur pengajuan/persetujuan sebelum transaksi masuk saldo resmi.
   - Tautan opsional:
     - Program Kerja (untuk menghitung realisasi RAB Proker di Modul 1 & 4),
     - Data Jamaah / KK (donatur atau penerima terdaftar), atau nama bebas (misal `"Hamba Allah"`).
   - Lampiran bukti transaksi (kwitansi, struk, mutasi transfer) disimpan secara privat.

5. **Integritas Data - Tanpa Hapus Permanen (_Void_ Beralasan)**
   - Transaksi yang sudah tercatat **tidak boleh dihapus permanen**.
   - Koreksi/pembatalan hanya dilakukan melalui aksi **Void**: status berubah menjadi `VOIDED` dengan alasan pembatalan wajib, identitas pembatal, dan waktu pembatalan.
   - Transaksi `VOIDED` tetap terlihat pada riwayat & audit trail namun dikecualikan dari perhitungan saldo dan laporan aktif.

6. **Verifikasi Pasca-Pencatatan oleh Pengawas**
   - Setiap transaksi `POSTED` memiliki status verifikasi:
     - `UNVERIFIED` (default saat baru dicatat Bendahara),
     - `VERIFIED` (telah dicek & sesuai bukti oleh `PENGAWAS`),
     - `NEEDS_CLARIFICATION` (memerlukan penjelasan/perbaikan bukti dari Bendahara + catatan wajib).
   - Verifikasi tidak menghalangi pembaruan saldo real-time, namun dashboard keuangan & halaman publik dapat menampilkan indikator persentase transaksi yang telah diverifikasi Pengawas.

7. **Tutup Buku Bulanan (_Period Lock_)**
   - Pada akhir bulan, `BENDAHARA` menjalankan **Tutup Buku** untuk bulan berjalan.
   - Sistem menyimpan _snapshot_ saldo per akun kas & per pos dana serta mengunci periode tersebut (`LOCKED`).
   - Selama periode terkunci, penambahan transaksi baru, penyuntingan, maupun _Void_ pada tanggal dalam bulan tersebut **ditolak oleh sistem**.
   - Pembukaan kembali (`UNLOCKED`) hanya dimungkinkan dalam kasus luar biasa oleh `ADMIN_KETUA` dengan alasan wajib yang langsung tercatat di Audit Log.

8. **Pelaporan & Ekspor**
   - **Laporan Jumat (Mingguan)** - ringkas, siap ditempel di papan pengumuman atau dibacakan sebelum shalat Jumat.
   - **Laporan Bulanan & Tahunan** - arus kas masuk/keluar, saldo awal & akhir per akun dan per pos dana.
   - **Ringkasan per Pos Dana (ISAK 35)** - memisahkan secara tegas saldo & mutasi Dana Tidak Terikat vs Dana Terikat.
   - **Realisasi Anggaran Proker (RAB vs Aktual)** - terhubung dengan Modul 1.
   - Seluruh laporan mendukung ekspor **PDF** dan **Excel `.xlsx`**.

---

### 4.4 Modul 4 - Pengawasan & Evaluasi

1. **Dashboard Pengawasan**
   - Panel terpadu yang menampilkan:
     - Realisasi anggaran Program Kerja vs RAB dan status jadwal (tepat waktu / terlambat / over-budget),
     - Status verifikasi transaksi keuangan (`UNVERIFIED`, `VERIFIED`, `NEEDS_CLARIFICATION`) per bulan,
     - Daftar dokumen legalitas berstatus `EXPIRING_SOON` atau `EXPIRED`,
     - Ringkasan temuan pengawasan yang masih terbuka berdasarkan tingkat keparahan (`HIGH`/`MEDIUM`/`LOW`).

2. **Audit Log Sistem (_Immutable / Append-Only_)**
   - Setiap operasi mutasi penting lintas 4 modul dan manajemen akses (create, update, void, verify, approve, lock/unlock, invite, reset password, role change) direkam secara otomatis dan tidak dapat diubah maupun dihapus.
   - Mencatat aktor, aksi, tipe & ID entitas, snapshot data sebelum & sesudah perubahan, alasan (bila ada), serta waktu kejadian.

3. **Evaluasi Program Kerja**
   - `PENGAWAS` dapat memberikan evaluasi terhadap setiap Program Kerja (berjalan maupun selesai).
   - Status kesesuaian aturan & amanah:
     - `COMPLIANT` (Sesuai aturan & amanah),
     - `NEEDS_IMPROVEMENT` (Perlu perbaikan),
     - `NON_COMPLIANT` (Tidak sesuai / terdapat penyimpangan).
   - Mencatat catatan evaluasi, temuan ringkas, dan rekomendasi perbaikan.

4. **Pelacakan Temuan & Tindak Lanjut**
   - Dapat ditautkan ke sumber masalah: transaksi keuangan, program kerja, surat, dokumen legalitas, atau bersifat umum (`GENERAL`).
   - Tingkat keparahan: `LOW`, `MEDIUM`, `HIGH`.
   - Alur status:
     - `OPEN` → `IN_PROGRESS` → `RESOLVED` (diperbarui oleh pengurus penanggung jawab disertai catatan & bukti tindak lanjut)
     - `RESOLVED` → `CLOSED` (atau dikembalikan ke `IN_PROGRESS` jika belum memadai) - **khusus oleh `PENGAWAS`**.

---

### 4.5 Halaman Publik Transparan

Diakses tanpa login melalui `/` (mode instalasi mandiri / `DEPLOYMENT_MODE=self-host`) atau `/[slug]` (mode layanan bersama / `DEPLOYMENT_MODE=saas`):

- **Profil Masjid**: nama, alamat, kontak resmi, logo, foto sampul, dan jadwal/info umum masjid.
- **Struktur Pengurus Periode Aktif**: hanya jabatan yang ditandai tampil publik (nomor kontak pribadi disembunyikan secara default kecuali diizinkan).
- **Transparansi Keuangan** (dikendalikan via pengaturan publikasi masjid `public_settings`):
  - `show_fund_balances` (default: `true`) - menampilkan total saldo per pos dana (Tidak Terikat vs Terikat).
  - `show_recent_transactions` (default: `false` / opsional) - menampilkan daftar ringkas mutasi terbaru.
  - `anonymize_donors` (default: `true`) - menampilkan nama donatur sebagai `"Hamba Allah"` atau inisial saja.
  - `show_verification_badge` (default: `true`) - menampilkan persentase transaksi yang sudah diverifikasi Pengawas.
  - `show_program_budget` (default: `false` / opsional) - menampilkan anggaran (RAB) dan realisasi pada daftar Program Kerja publik.
- **Program Kerja Publik**: daftar Proker berstatus `is_public = true` beserta progres dan ringkasan serapan anggaran (bila diaktifkan).
- **Dokumentasi Kegiatan Publik**: galeri foto & ringkasan kegiatan dengan `is_public = true`.
- **Halaman Publik Platform**: Syarat & Ketentuan (`/terms`), Kebijakan Privasi (`/privacy`), Tentang Kami (`/about`), dan Dukung Kami (`/donate`, dilengkapi komentar & doa publik dengan email opsional privat).
- **Batasan Privasi Mutlak**: Data Jamaah, Surat-Menyurat, Dokumen Legalitas privat, Audit Log, dan Temuan Internal **tidak pernah** ditampilkan di halaman publik.

---

## 5. Roadmap Implementasi Bertahap

### Fase 0 - Fondasi, Auth, Multi-Tenancy & Storage

- Inisialisasi proyek TanStack Start + Vite + Bun + TypeScript + Tailwind CSS + shadcn/ui.
- Setup koneksi PostgreSQL + Drizzle ORM + `drizzle-kit` + validasi environment (`DEPLOYMENT_MODE`, `STORAGE_DRIVER`).
- Implementasi Better Auth (Email + Kata Sandi), `must_change_password`, _first-boot setup wizard_ (instalasi mandiri), registrasi masjid (`/register`, layanan bersama) dengan verifikasi email & anti-spam (`pending_registrations`, `rate_limits`, blokir _disposable email_, Turnstile opsional, cek slug live 500ms), batas maksimal 3 masjid aktif per akun, serta **Tautan Undangan** & pembuatan akun langsung (`DIRECT_CREATE` pada layanan bersama).
- Implementasi tenant resolver, RBAC guard 5 role preset, `auditService.record()`, `StorageAdapter` (`local` & `s3`), `EmailAdapter` (`console` & `resend`), dan endpoint aman `/api/files/$id`.
- Seeding default saat masjid baru dibuat (pos dana dasar ISAK 35, kategori transaksi standar, tag jamaah awal).

### Fase 1 - Modul 1 (Perencanaan & Kelembagaan)

- CRUD Periode Kepengurusan (`DRAFT`/`ACTIVE`/`ARCHIVED`), Bidang & Tupoksi, dan Struktur Pengurus.
- Repositori Dokumen Legalitas + unggah berkas privat + logika pengingat masa berlaku (`VALID`/`EXPIRING_SOON`/`EXPIRED`).
- Program Kerja & item RAB dengan alur persetujuan (`DRAFT → SUBMITTED → APPROVED → IN_PROGRESS → COMPLETED / CANCELLED`).

### Fase 2 - Modul 3 (Keuangan) & Transparansi Publik Inti

- CRUD Akun Kas/Bank, Pos Dana (`UNRESTRICTED` vs `RESTRICTED`), dan Kategori Transaksi.
- Pencatatan transaksi langsung (`INCOME`, `EXPENSE`, `TRANSFER`) dengan nominal Rupiah penuh, unggah bukti, tautan opsional ke Proker, dan fitur **Void** beralasan (tanpa hapus permanen).
- Verifikasi pasca-pencatatan oleh `PENGAWAS` (`UNVERIFIED`/`VERIFIED`/`NEEDS_CLARIFICATION`).
- Tutup Buku Bulanan (_Period Lock_) + snapshot saldo & unlock beralasan oleh `ADMIN_KETUA`.
- Laporan Jumat, Bulanan, Tahunan, Ringkasan Pos Dana (ISAK 35), Realisasi RAB Proker + ekspor PDF & Excel `.xlsx`.
- Halaman Publik Transparan awal (profil, struktur pengurus aktif, ringkasan kas sesuai `public_settings`, Proker publik) serta halaman publik platform (`/terms`, `/privacy`, `/about`, `/donate`).

### Fase 3 - Modul 2 (Administrasi & Arsip)

- Agenda Surat Masuk/Keluar, penomoran otomatis atomik per masjid/tahun, disposisi surat, dan arsip file scan/PDF.
- Template dasar & generator PDF Surat Keluar berkop masjid.
- Data Jamaah berbasis KK & Individu, wilayah RT/RW, tag fleksibel (internal-only), serta integrasi tautan opsional ke transaksi keuangan di Modul 3.
- Dokumentasi Kegiatan + galeri foto/lampiran + integrasi ke Halaman Publik (`is_public`).

### Fase 4 - Modul 4 (Pengawasan & Evaluasi) & Pemolesan

- Dashboard Pengawasan lintas modul (realisasi Proker vs RAB, status verifikasi keuangan, legalitas akan berakhir, temuan aktif).
- Antarmuka penelusuran Audit Log (filter aktor, modul, tanggal, entitas, diff data sebelum/sesudah).
- Evaluasi Program Kerja oleh `PENGAWAS`.
- Sistem Temuan & Tindak Lanjut (`OPEN → IN_PROGRESS → RESOLVED → CLOSED`) dengan penugasan & penutupan khusus `PENGAWAS`.
- Pengujian menyeluruh isolasi tenant, RBAC matrix, _edge cases_ Tutup Buku/Void/penomoran atomik, serta responsivitas mobile.

_Pembahasan teknis deployment - Docker, hosting layanan bersama, backup, dan monitoring - dijadwalkan terpisah._
