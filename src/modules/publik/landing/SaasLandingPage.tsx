import { Link } from "@tanstack/react-router";
import { ArrowRight, Globe, MessageSquare, Plus, ShieldCheck } from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicChrome";
import { Button } from "@/components/ui/button";
import { LandingNavbar } from "@/modules/publik/landing/LandingNavbar";
import { ModuleShowcaseSection } from "@/modules/publik/landing/ModuleShowcaseSection";

const STEPS = [
  {
    number: "01",
    title: "Buat Ruang Kerja Masjid",
    description: "Pilih slug publik /[slug] dan aktifkan profil DKM dalam hitungan menit.",
  },
  {
    number: "02",
    title: "Undang Pengurus Tanpa SMTP",
    description:
      "Bagikan tautan undangan lewat WhatsApp atau buat akun sementara sesuai 5 peran DKM.",
  },
  {
    number: "03",
    title: "Catat & Publikasikan Amanah",
    description:
      "Kelola kas ISAK 35, tutup buku bulanan, dan buka laporan publik yang terverifikasi Pengawas.",
  },
] as const;

const PRINCIPLES = [
  {
    title: "Kepatuhan Dana Terikat ISAK 35",
    description:
      "Kas operasional (tidak terikat) dipisahkan secara tegas dari amanah zakat, infak khusus, wakaf, dan pembangunan.",
  },
  {
    title: "Pemisahan Wewenang 5 Peran",
    description:
      "Bendahara mencatat transaksi, Admin/Ketua menyetujui Proker, dan Pengawas memverifikasi serta mengawasi jejak audit.",
  },
  {
    title: "Privasi Data Jamaah Internal-Only",
    description:
      "Data KK, individu jamaah, arsip surat, dan temuan internal tidak pernah ditampilkan di halaman publik masjid.",
  },
  {
    title: "Satu Codebase SaaS & Self-Host",
    description:
      "Gunakan langsung di mode SaaS multi-masjid atau pasang mandiri (self-host) untuk satu masjid Anda.",
  },
] as const;

const FAQ_ITEMS = [
  {
    question: "Apakah wajib menyiapkan server email (SMTP)?",
    answer:
      "Tidak. Pengurus dapat mengundang anggota DKM lain melalui tautan undangan WhatsApp atau membuat akun sementara secara langsung tanpa konfigurasi SMTP.",
  },
  {
    question: "Bagaimana pemisahan dana Zakat/Wakaf dengan kas operasional?",
    answer:
      "Setiap transaksi dicatat pada pos dana sesuai klasifikasi ISAK 35. Dana tidak terikat untuk operasional dipisahkan secara tegas dari dana terikat seperti zakat, infak khusus, wakaf, dan pembangunan.",
  },
  {
    question: "Apakah data jamaah tampil di halaman publik masjid?",
    answer:
      "Tidak. Data KK, profil individu jamaah, arsip surat, serta temuan pengawasan bersifat internal. Halaman publik /[slug] hanya menampilkan informasi yang memang Anda izinkan untuk publikasi.",
  },
  {
    question: "Bisakah satu pengurus mengelola lebih dari satu masjid?",
    answer:
      "Bisa. Pada mode SaaS, satu akun dapat tergabung di beberapa ruang kerja masjid dengan isolasi data dan peran yang terpisah di setiap masjid.",
  },
  {
    question: "Apa perbedaan mode SaaS dan Self-Host?",
    answer:
      "Mode SaaS memungkinkan banyak masjid mendaftar dan mengelola ruang kerjanya masing-masing pada satu instansi. Mode Self-Host dijalankan secara mandiri untuk satu masjid dengan halaman publik langsung di alamat utama.",
  },
] as const;

export function SaasLandingPage({ user }: { user: { email: string } | null }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <LandingNavbar user={user} />

      <main className="flex-1">
        <section className="mx-auto w-full max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3.5 py-1 text-xs font-medium text-muted-foreground">
            Mode SaaS &amp; Self-Host · Standar ISAK 35
          </p>

          <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-bold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Tata kelola masjid yang{" "}
            <span className="text-primary">tertib, amanah, dan transparan.</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-balance text-muted-foreground sm:text-lg">
            Platform administrasi DKM untuk mengelola kelembagaan, keuangan berbasis ISAK 35, hingga
            halaman publik jamaah tanpa kerumitan teknis.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <>
                <Button
                  render={<Link to="/app" />}
                  nativeButton={false}
                  className="h-11 rounded-full px-6"
                >
                  Buka Dashboard
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  render={<Link to="/register" />}
                  nativeButton={false}
                  variant="outline"
                  className="h-11 rounded-full px-6"
                >
                  Daftar Masjid Baru
                </Button>
              </>
            ) : (
              <>
                <Button
                  render={<Link to="/register" />}
                  nativeButton={false}
                  className="h-11 rounded-full px-6"
                >
                  Daftar Masjid Gratis
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  render={<Link to="/login" />}
                  nativeButton={false}
                  variant="outline"
                  className="h-11 rounded-full px-6"
                >
                  Masuk Pengurus
                </Button>
              </>
            )}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-border pt-8 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              Isolasi Data per Masjid
            </span>
            <span className="inline-flex items-center gap-2">
              <MessageSquare className="size-4 text-primary" aria-hidden="true" />
              Undang Pengurus Tanpa SMTP
            </span>
            <span className="inline-flex items-center gap-2">
              <Globe className="size-4 text-primary" aria-hidden="true" />
              Halaman Publik /[slug]
            </span>
          </div>
        </section>

        <ModuleShowcaseSection />

        <section id="cara-kerja" className="border-t border-border py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Mulai tertib dalam <span className="text-primary">tiga langkah.</span>
            </h2>

            <div className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-6 right-[16.67%] left-[16.67%] hidden border-t border-dashed border-border md:block"
              />
              {STEPS.map((step) => (
                <div
                  key={step.number}
                  className="relative flex items-start gap-4 text-left md:flex-col md:items-center md:gap-0 md:text-center"
                >
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border bg-card font-mono text-sm font-semibold text-primary shadow-sm">
                    {step.number}
                  </div>
                  <div className="md:mt-5">
                    <h3 className="text-lg font-semibold tracking-tight text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="keunggulan" className="border-t border-border py-16 sm:py-24">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12 lg:px-8">
            <div>
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
                Dirancang untuk realitas operasional DKM di Indonesia.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                Setiap batasan akses dan pemisahan data dibuat agar laporan masjid lebih mudah
                dipertanggungjawabkan kepada jamaah.
              </p>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {PRINCIPLES.map((item) => (
                <div key={item.title} className="py-5 first:pt-5 last:pb-5">
                  <h3 className="text-base font-semibold tracking-tight text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="border-t border-border py-16 sm:py-24">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12 lg:px-8">
            <div>
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
                Pertanyaan yang sering diajukan.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                Ringkasan hal-hal praktis seputar pendaftaran, keamanan data, dan penggunaan Idarah
                oleh pengurus DKM.
              </p>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {FAQ_ITEMS.map((item) => (
                <details key={item.question} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm text-left text-base font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                    <span>{item.question}</span>
                    <Plus
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 pr-8 text-sm leading-relaxed text-muted-foreground">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-muted/20 bg-dot-grid py-16 text-center sm:py-20">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Siap menertibkan administrasi masjid Anda?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground">
              Mulai ruang kerja DKM dalam hitungan menit dan hadirkan laporan yang transparan bagi
              jamaah.
            </p>
            <div className="mt-7 flex justify-center">
              <Button
                render={<Link to={user ? "/app" : "/register"} />}
                nativeButton={false}
                className="h-11 rounded-full px-6"
              >
                {user ? "Buka Dashboard" : "Daftar Masjid Gratis"}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
