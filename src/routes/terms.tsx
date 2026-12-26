import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentLayout } from "@/modules/publik/legal/LegalDocumentLayout";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [{ title: "Syarat & Ketentuan - Idarah" }],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalDocumentLayout
      activeDoc="terms"
      title="Syarat & Ketentuan"
      subtitle="Ketentuan penggunaan platform administrasi DKM Idarah untuk pengurus dan masjid yang terdaftar."
      lastUpdated="26 Desember 2026"
    >
      <section>
        <h2>1. Ruang Lingkup Layanan</h2>
        <p>
          Idarah adalah platform administrasi Dewan Kemakmuran Masjid (DKM) yang dapat dijalankan
          dalam dua mode operasional: layanan bersama (SaaS multi-masjid) dan instalasi mandiri
          (self-host) pada infrastruktur masjid masing-masing.
        </p>
        <p>Layanan yang disediakan saat ini mencakup serta sedang dikembangkan bertahap:</p>
        <ul>
          <li>
            Pengelolaan kelembagaan masjid, termasuk profil organisasi, periode kepengurusan,
            struktur pengurus, dan program kerja.
          </li>
          <li>
            Pencatatan dan pelaporan keuangan berbasis standar ISAK 35 dengan pemisahan dana terikat
            dan dana tidak terikat.
          </li>
          <li>
            Roadmap pengembangan lanjutan mencakup modul administrasi persuratan, data jamaah,
            dokumen legalitas, serta pengawasan internal dengan jejak audit.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Akun Pengurus &amp; Isolasi Data Masjid</h2>
        <p>
          Setiap masjid yang terdaftar memiliki ruang data yang terisolasi dari masjid lain.
          Pengurus utama dengan peran <strong>ADMIN_KETUA</strong> bertanggung jawab atas
          pendaftaran awal, penunjukan pengurus lain melalui tautan undangan, serta peninjauan hak
          akses secara berkala.
        </p>
        <ul>
          <li>
            Akses operasional dibedakan ke dalam 5 peran DKM sesuai tugas dan wewenang masing-masing
            pengurus.
          </li>
          <li>
            Setiap pengguna wajib menjaga kerahasiaan kata sandi, tidak membagikan akun pribadi, dan
            segera memperbarui kata sandi sementara saat pertama kali masuk.
          </li>
          <li>
            Tindakan administratif yang dilakukan melalui akun pengurus tercatat dan dianggap sah
            sebagai aktivitas pengurus masjid terkait.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Kebenaran Data &amp; Amanah Keuangan</h2>
        <p>
          Pengurus DKM bertanggung jawab penuh atas keakuratan, kelengkapan, dan keabsahan seluruh
          informasi yang diinput ke dalam Idarah, termasuk transaksi penerimaan kas, pengeluaran
          kas, saldo awal, dan keterangan program kerja.
        </p>
        <ul>
          <li>
            Pencatatan dana wajib memisahkan antara dana terikat (yang memiliki peruntukan khusus
            dari donatur atau program) dan dana tidak terikat agar laporan mencerminkan kondisi
            amanah yang sebenarnya.
          </li>
          <li>
            Pengguna dilarang memasukkan data palsu, memanipulasi bukti transaksi, atau memanfaatkan
            platform untuk aktivitas yang melanggar hukum maupun prinsip pengelolaan masjid yang
            amanah.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Publikasi &amp; Transparansi Jamaah</h2>
        <p>
          Idarah menyediakan halaman transparansi publik pada alamat <code>/[slug]</code> bagi
          masjid yang mengaktifkannya. Pengurus menentukan sendiri informasi apa yang layak
          ditampilkan kepada jamaah melalui pengaturan visibilitas halaman publik.
        </p>
        <p>
          Seluruh data internal yang bersifat rahasia atau pribadi tetap berada di ruang kerja
          terbatas dan tidak dipublikasikan ke halaman publik masjid.
        </p>
      </section>

      <section>
        <h2>5. Perubahan Ketentuan &amp; Batasan Tanggung Jawab</h2>
        <p>
          Dokumen ini merupakan draf syarat dan ketentuan penggunaan Idarah yang dapat diperbarui
          dari waktu ke waktu mengikuti perkembangan fitur, kebutuhan operasional, maupun ketentuan
          peraturan yang berlaku. Tanggal pembaruan terakhir selalu dicantumkan di bagian atas
          halaman ini.
        </p>
        <p>
          Idarah berupaya menjaga ketersediaan dan integritas sistem secara wajar, namun tidak
          bertanggung jawab atas kerugian akibat kesalahan input pengurus, kelalaian menjaga
          kredensial akun, atau gangguan infrastruktur di luar kendali pengelola. Pada mode
          self-host, keamanan server, cadangan data, dan pemeliharaan infrastruktur sepenuhnya
          menjadi tanggung jawab pengelola masjid terkait.
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
