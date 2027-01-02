import { Link } from "@tanstack/react-router";
import { ArrowRight, Globe, MessageSquare, Plus, ShieldCheck } from "lucide-react";
import ctaBackgroundImage from "@/assets/rafael-peier-bjrTidJ7C0g-unsplash.webp";
import { BismillahCalligraphy } from "@/components/bismillah-calligraphy";
import { PublicFooter } from "@/components/layout/PublicChrome";
import { Button } from "@/components/ui/button";
import { PublicMosquePreviewCard } from "@/modules/onboarding/AuthShowcasePanels";
import { HowItWorksSection } from "@/modules/publik/landing/HowItWorksSection";
import { LandingNavbar } from "@/modules/publik/landing/LandingNavbar";
import { ModuleShowcaseSection } from "@/modules/publik/landing/ModuleShowcaseSection";

const HERO_ROTATING_WORDS = [
  { label: "tertib.", delay: "-0.5s" },
  { label: "amanah.", delay: "2s" },
  { label: "transparan.", delay: "4.5s" },
] as const;

const PRINCIPLES = [
  {
    title: "Amanah Dana Terikat ISAK 35",
    description:
      "Kas operasional (tidak terikat) dipisahkan secara tegas dari amanah zakat, infak khusus, wakaf, dan pembangunan agar laporan keuangan selalu akurat dan dapat dipertanggungjawabkan.",
  },
  {
    title: "Pemisahan Wewenang 5 Peran DKM",
    description:
      "Bendahara mencatat transaksi, Admin/Ketua menyetujui program kerja, Sekretaris mengelola kelembagaan, dan Pengawas memverifikasi transaksi serta meninjau jejak audit.",
  },
  {
    title: "Privasi Data Jamaah Internal-Only",
    description:
      "Data kartu keluarga, individu jamaah, arsip surat, dan catatan pengawasan internal hanya dapat diakses pengurus berwenang dan tidak pernah tampil di halaman publik masjid.",
  },
  {
    title: "Akses Pengurus & Verifikasi Akun Aman",
    description:
      "Penambahan pengurus melalui tautan undangan maupun pembuatan akun langsung dilengkapi verifikasi email otomatis sehingga setiap akun benar-benar tervalidasi sebelum aktif.",
  },
] as const;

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

export function SaasLandingPage({ user }: { user: { email: string } | null }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <LandingNavbar user={user} />

      <main className="flex-1">
        <section className="relative overflow-x-clip">
          <div className="relative py-8 sm:py-20 lg:py-28">
            <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="lg:w-1/2 lg:pr-10">
                <div className="mt-2 inline-flex items-center text-secondary">
                  <BismillahCalligraphy className="h-9 max-w-full w-auto sm:h-11" />
                </div>
                <h1 className="mt-4 max-w-xl text-4xl font-bold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-[3.35rem]">
                  Tata kelola masjid yang{" "}
                  <span className="sr-only">tertib, amanah, dan transparan.</span>
                  <span
                    aria-hidden="true"
                    className="relative -my-[0.12em] inline-grid overflow-hidden py-[0.12em] align-bottom text-secondary"
                  >
                    <span className="invisible col-start-1 row-start-1 whitespace-nowrap">
                      transparan.
                    </span>
                    {HERO_ROTATING_WORDS.map((word, index) => (
                      <span
                        key={word.label}
                        data-initial={index === 0 ? "true" : undefined}
                        className="animate-word-rotate col-start-1 row-start-1 whitespace-nowrap"
                        style={{ animationDelay: word.delay }}
                      >
                        {word.label}
                      </span>
                    ))}
                  </span>
                </h1>

                <p className="mt-4 mb-8 max-w-xl text-base leading-relaxed text-balance text-muted-foreground sm:text-lg">
                  Platform administrasi DKM untuk mengelola kelembagaan, keuangan berbasis ISAK 35,
                  hingga halaman publik jamaah tanpa kerumitan teknis.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  {user ? (
                    <Button render={<Link to="/app" />} nativeButton={false} className="h-11 px-6">
                      Buka Dashboard
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  ) : (
                    <>
                      <Button
                        render={<Link to="/register" />}
                        nativeButton={false}
                        className="h-11 px-6"
                      >
                        Daftar Masjid Gratis
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        render={<Link to="/login" />}
                        nativeButton={false}
                        variant="outline"
                        className="h-11 px-6"
                      >
                        Masuk Pengurus
                      </Button>
                    </>
                  )}
                </div>

                <div className="mt-12 border-t border-border pt-7">
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck
                        className="size-4 text-primary dark:text-secondary"
                        aria-hidden="true"
                      />
                      Isolasi Data per Masjid
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <MessageSquare
                        className="size-4 text-primary dark:text-secondary"
                        aria-hidden="true"
                      />
                      Verifikasi Email &amp; Tautan Undangan
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <Globe
                        className="size-4 text-primary dark:text-secondary"
                        aria-hidden="true"
                      />
                      Halaman Publik /[slug]
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-20 mx-auto mt-14 w-full max-w-6xl px-4 sm:px-6 lg:absolute lg:top-20 lg:-right-8 lg:bottom-14 lg:left-[52%] lg:mx-0 lg:mt-0 lg:w-auto lg:max-w-none lg:px-0 perspective-near">
              <div className="relative h-full max-w-2xl before:pointer-events-none before:absolute before:-inset-x-2 before:top-2 before:-bottom-2 before:rounded-[calc(var(--radius)+1rem)] before:border before:border-secondary/40 before:bg-secondary/15 lg:before:-inset-x-4 lg:before:top-4 lg:before:-bottom-4 lg:before:skew-x-6">
                <div className="relative flex h-full flex-col justify-center overflow-hidden rounded-2xl border border-border bg-muted/25 bg-dot-grid p-5 shadow-xl shadow-black/5 ring-1 ring-border sm:p-7 lg:-translate-y-2 lg:skew-x-6 lg:p-8">
                  <div className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-primary/60 bg-card/90 px-3 py-1 text-xs font-medium text-foreground shadow-xs">
                    <span
                      className="size-1.5 rounded-full bg-primary animate-ping"
                      aria-hidden="true"
                    />
                    Pratinjau Halaman Publik
                  </div>
                  <PublicMosquePreviewCard
                    mosqueName="Masjid Al-Ikhlas"
                    slug="masjid-al-ikhlas"
                    mosqueAddress="Jl. Merdeka No. 10, Bandung"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <HowItWorksSection />

        <ModuleShowcaseSection isLoggedIn={Boolean(user)} />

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

        <section className="border-t border-border bg-muted/20 bg-dot-grid py-16 sm:py-20">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-zinc-950 py-8 px-6 text-white shadow-lg ring-1 ring-border/60 md:p-16 lg:p-20">
              <img
                src={ctaBackgroundImage}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 size-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-linear-to-r from-black/85 via-black/65 to-black/40"
              />
              <div className="relative z-10 max-w-xl max-md:pr-6 sm:max-md:pr-8">
                <h2 className="text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl">
                  Siap menertibkan administrasi masjid Anda?
                </h2>
                <p className="mt-4 mb-6 text-base leading-relaxed text-balance text-white/80">
                  Mulai ruang kerja DKM dalam hitungan menit dan hadirkan laporan yang transparan
                  bagi jamaah.
                </p>
                <Button
                  render={<Link to={user ? "/app" : "/register"} />}
                  nativeButton={false}
                  className="h-11 px-6 ring-1 ring-white/15"
                >
                  {user ? "Buka Dashboard" : "Daftar Masjid Gratis"}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="hidden relative z-10 lg:block max-lg:mask-b-from-35% max-lg:pt-6 max-md:mt-4 lg:absolute lg:inset-0 lg:top-12 lg:ml-auto lg:w-2/5">
                <div aria-hidden="true" className="relative">
                  <div className="absolute -top-6 -right-6 bottom-0 left-40 z-10 rounded-xl border border-white/15 bg-black/45 shadow-xl backdrop-blur-md sm:left-52" />
                  <div className="mask-b-from-50% relative overflow-hidden rounded-xl border border-white/15 bg-black/30 backdrop-blur-sm">
                    <div className="absolute inset-y-0 left-0 w-36 border-r border-white/15 sm:w-48">
                      <div className="flex gap-1.5 px-4 pt-4">
                        <div className="size-2 rounded-full border border-white/25 bg-white/15" />
                        <div className="size-2 rounded-full border border-white/25 bg-white/15" />
                        <div className="size-2 rounded-full border border-white/25 bg-white/15" />
                      </div>
                    </div>
                    <div className="ml-auto w-[calc(100%-9rem)] sm:w-[calc(100%-12rem)]">
                      <div className="h-11 border-b border-white/15" />
                      <div className="relative h-56 lg:h-80">
                        <div className="absolute inset-0 bg-[repeating-linear-gradient(-45deg,rgba(255,255,255,0.14),rgba(255,255,255,0.14)_1px,transparent_1px,transparent_6px)] opacity-60" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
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
      </main>

      <PublicFooter />
    </div>
  );
}
