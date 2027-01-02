/** Daftar pertanyaan umum yang ditampilkan di landing page dan JSON-LD FAQPage. */
export const FAQ_ITEMS = [
  {
    question: "Apakah Idarah gratis digunakan dan bebas iklan?",
    answer:
      "Ya. Idarah gratis digunakan oleh pengurus DKM tanpa biaya langganan wajib serta bebas iklan maupun pop-up komersial agar pengurus dapat bekerja dengan khusyuk.",
  },
  {
    question: "Bagaimana cara menambahkan pengurus baru ke ruang kerja masjid?",
    answer:
      "Admin/Ketua dapat membagikan tautan undangan sekali pakai lewat WhatsApp atau membuatkan akun langsung dari menu Pengurus. Setiap akun baru wajib menyelesaikan verifikasi email dan mengatur kata sandi sendiri sebelum aktif.",
  },
  {
    question: "Bagaimana pemisahan dana Zakat dan Wakaf dengan kas operasional?",
    answer:
      "Setiap transaksi dicatat pada pos dana sesuai klasifikasi ISAK 35. Dana tidak terikat untuk operasional dipisahkan secara tegas dari dana terikat seperti zakat, infak khusus, wakaf, dan pembangunan.",
  },
  {
    question: "Apakah data jamaah tampil di halaman publik masjid?",
    answer:
      "Tidak. Data jamaah, arsip surat, dokumen legalitas privat, serta temuan pengawasan bersifat internal. Halaman publik /[slug] hanya menampilkan informasi yang secara sadar Anda izinkan melalui pengaturan publikasi.",
  },
  {
    question: "Bisakah satu pengurus mengelola lebih dari satu masjid?",
    answer:
      "Bisa. Satu akun pengurus dapat tergabung hingga maksimal 3 masjid aktif (baik yang didaftarkan sendiri maupun lewat undangan) dengan isolasi data dan peran terpisah. Penambahan masjid baru dapat dilakukan dari dashboard oleh akun Admin/Ketua.",
  },
] as const;
