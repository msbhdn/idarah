import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentLayout } from "@/modules/publik/legal/LegalDocumentLayout";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [{ title: "Kebijakan Privasi - Idarah" }],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalDocumentLayout
      activeDoc="privacy"
      title="Kebijakan Privasi"
      subtitle="Bagaimana Idarah mengelola, melindungi, dan membatasi visibilitas data pengurus serta jamaah."
      lastUpdated="26 Desember 2026"
    >
      <section>
        <h2>1. Komitmen Privasi Amanah</h2>
        <p>
          Idarah berkomitmen menjaga privasi dan kerahasiaan data setiap masjid, pengurus, donatur,
          dan jamaah. Kami memandang data yang dipercayakan kepada platform sebagai bagian dari
          amanah organisasi yang harus dikelola secara tertib, terbatas sesuai kebutuhan, dan
          terlindungi dari akses yang tidak berwenang.
        </p>
      </section>

      <section>
        <h2>2. Data yang Kami Kelola</h2>
        <p>Untuk menjalankan fungsi administrasi DKM, Idarah memproses kategori data berikut:</p>
        <ul>
          <li>
            <strong>Profil masjid:</strong> nama, alamat unik (slug), alamat fisik, kontak resmi,
            logo, serta pengaturan publikasi halaman masjid.
          </li>
          <li>
            <strong>Akun pengurus:</strong> nama, alamat email, kata sandi ter-hash, peran DKM,
            status keaktifan akun, dan status undangan.
          </li>
          <li>
            <strong>Catatan kelembagaan &amp; keuangan:</strong> periode kepengurusan, susunan
            pengurus, program kerja, akun/dana, serta transaksi penerimaan dan pengeluaran kas.
          </li>
          <li>
            <strong>Bukti persetujuan ketentuan:</strong> penanda persetujuan beserta waktu
            persetujuan syarat dan ketentuan (<code>termsAcceptedAt</code>) saat pendaftaran masjid
            atau aktivasi akun pengurus.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Jaminan Data Internal-Only</h2>
        <p>
          Demi keamanan dan perlindungan privasi jamaah, kategori data berikut selalu disimpan
          sebagai data internal yang hanya dapat diakses oleh pengurus berwenang dan tidak pernah
          ditampilkan pada halaman publik masjid:
        </p>
        <ul>
          <li>Data Jamaah dan informasi kontak pribadi jamaah.</li>
          <li>Arsip Surat masuk, surat keluar, dan korespondensi internal.</li>
          <li>Dokumen Legalitas yang bersifat privat atau administratif.</li>
          <li>Audit Log aktivitas pengguna dan perubahan data sistem.</li>
          <li>Temuan Internal serta catatan pengawasan pengurus.</li>
        </ul>
      </section>

      <section>
        <h2>4. Kendali Transparansi oleh DKM</h2>
        <p>
          Setiap DKM memiliki kendali penuh atas konten yang tampil di halaman publik{" "}
          <code>/[slug]</code>. Pengurus dapat memilih apakah ringkasan keuangan, struktur
          kepengurusan aktif, dan program kerja ditampilkan kepada publik, termasuk menerapkan
          anonimisasi nama donatur (misalnya sebagai Hamba Allah) ketika diperlukan.
        </p>
      </section>

      <section>
        <h2>5. Penyimpanan Lokal, Keamanan, dan Tanpa Pelacak Iklan</h2>
        <p>
          Idarah tidak menjual data pengguna kepada pihak ketiga dan tidak memasang pelacak iklan
          atau skrip periklanan pihak ketiga. Penyimpanan pada peramban pengguna hanya digunakan
          untuk kebutuhan fungsional utama aplikasi:
        </p>
        <ul>
          <li>Cookie sesi autentikasi untuk menjaga status masuk pengurus secara aman.</li>
          <li>Preferensi tema tampilan antarmuka (Terang, Gelap, atau mengikuti Sistem).</li>
        </ul>
        <p>
          Seluruh komunikasi sensitif dan kata sandi dikelola menggunakan praktik keamanan standar
          serta isolasi data per masjid pada tingkat aplikasi.
        </p>
      </section>

      <section>
        <h2>6. Retensi &amp; Penghapusan Data</h2>
        <p>
          Data masjid disimpan selama ruang kerja aktif digunakan untuk mendukung keberlangsungan
          administrasi, pelaporan keuangan tahunan, dan kebutuhan audit internal DKM. Pengurus DKM
          yang berwenang dapat memperbarui, menonaktifkan publikasi, atau mengajukan pengelolaan
          serta penghapusan data sesuai kebijakan organisasi dan peraturan yang berlaku.
        </p>
        <p>
          Dokumen ini merupakan draf kebijakan privasi Idarah dan dapat disesuaikan seiring
          penambahan fitur serta kebutuhan kepatuhan layanan.
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
