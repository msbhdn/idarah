import { cn } from "@/lib/utils";

function CornerCrosshair({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute z-10 size-3 before:absolute before:inset-0 before:m-auto before:h-px before:bg-foreground/30 after:absolute after:inset-0 after:m-auto after:w-px after:bg-foreground/30",
        className
      )}
    />
  );
}

function StepNumber({ value }: { value: number }) {
  return (
    <div className="mb-4 flex size-6 items-center justify-center rounded-full border border-secondary/60 bg-secondary/20 font-mono text-xs font-semibold text-foreground lg:absolute lg:top-0 lg:left-0 lg:mb-0">
      {value}
    </div>
  );
}

/** Three-step architectural workflow section modeled after Tailark how-it-works-7. */
export function HowItWorksSection() {
  return (
    <section id="cara-kerja" className="border-t border-border bg-background py-16 sm:py-24">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Mulai tertib dalam <span className="text-primary">tiga langkah.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-balance text-muted-foreground sm:text-lg">
            Alur kerja ringkas yang membawa pengurus DKM dari pendaftaran hingga{" "}
            <span className="font-medium text-foreground">laporan publik terverifikasi</span> tanpa
            kerumitan teknis.
          </p>
        </div>

        <div className="relative mx-auto mt-12 max-w-md lg:max-w-none">
          <CornerCrosshair className="top-0 left-0 -translate-x-[calc(50%-0.5px)] -translate-y-[calc(50%-0.5px)]" />
          <CornerCrosshair className="top-0 right-0 translate-x-[calc(50%-0.5px)] -translate-y-[calc(50%-0.5px)]" />
          <CornerCrosshair className="right-0 bottom-0 translate-x-[calc(50%-0.5px)] translate-y-[calc(50%-0.5px)]" />
          <CornerCrosshair className="bottom-0 left-0 -translate-x-[calc(50%-0.5px)] translate-y-[calc(50%-0.5px)]" />

          <div className="grid overflow-hidden border border-border divide-border max-lg:divide-y lg:grid-cols-3 lg:divide-x">
            <div className="row-span-2 grid grid-rows-subgrid gap-8 p-7 sm:p-8">
              <div aria-hidden="true" className="relative flex flex-col justify-end lg:pt-10">
                <StepNumber value={1} />
                <div className="mask-b-from-65% relative -mx-2 px-2 pt-6 before:absolute before:inset-x-4 before:top-4 before:bottom-0 before:rounded-2xl before:border before:border-border/70 before:bg-card/70 after:absolute after:inset-x-6 after:top-2 after:bottom-0 after:rounded-2xl after:border after:border-border/50 after:bg-card/50">
                  <div className="relative z-10 rounded-2xl border border-border bg-card p-4 pb-8 text-xs shadow-lg">
                    <p className="text-sm font-semibold text-foreground">Masjid Al-Ikhlas</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Ruang kerja · /masjid-al-ikhlas
                    </p>
                    <div className="my-3.5 grid grid-cols-2 gap-2">
                      <div className="flex gap-2 rounded-md border border-border bg-background p-2 shadow-xs">
                        <div className="w-1 shrink-0 rounded-full bg-primary" />
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">Mode</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            SaaS Multi-Masjid
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2 rounded-md border border-border bg-background p-2 shadow-xs">
                        <div className="w-1 shrink-0 rounded-full bg-secondary" />
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">Standar</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            ISAK 35 Aktif
                          </p>
                        </div>
                      </div>
                    </div>
                    <p className="text-muted-foreground">
                      Tersedia di{" "}
                      <span className="font-medium text-primary dark:text-secondary">
                        /masjid-al-ikhlas
                      </span>
                    </p>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="font-semibold tracking-tight text-foreground">
                  Buat Ruang Kerja Masjid
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Pilih slug publik /[slug], selesaikan verifikasi email, dan aktifkan ruang kerja
                  DKM dalam hitungan menit.
                </p>
              </div>
            </div>

            <div className="row-span-2 grid grid-rows-subgrid gap-8 p-7 sm:p-8">
              <div aria-hidden="true" className="relative flex flex-col justify-center lg:pt-10">
                <StepNumber value={2} />
                <div className="relative py-2">
                  <div className="absolute inset-1/4 m-auto rounded-full bg-linear-to-br from-primary/20 to-secondary/30 blur-2xl" />
                  <div className="bg-dot-grid mask-y-from-55% mask-r-from-70% absolute inset-0 opacity-70" />
                  <div className="relative space-y-3 border-l border-dashed border-border py-2 pl-4 select-none">
                    <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <span className="font-mono text-[11px] text-muted-foreground">01</span>
                      <span>Admin buat tautan</span>
                    </div>
                    <div className="relative -ml-6 flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5 text-xs shadow-md ring-1 ring-border/60">
                      <div className="flex items-center -space-x-2">
                        <span className="flex size-6 items-center justify-center rounded-full border-2 border-card bg-primary text-[10px] font-semibold text-primary-foreground">
                          A
                        </span>
                        <span className="flex size-6 items-center justify-center rounded-full border-2 border-card bg-secondary text-[10px] font-semibold text-secondary-foreground">
                          S
                        </span>
                        <span className="flex size-6 items-center justify-center rounded-full border-2 border-card bg-primary/85 text-[10px] font-semibold text-primary-foreground">
                          B
                        </span>
                      </div>
                      <span className="font-medium text-foreground">5 peran DKM bergabung</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <span className="font-mono text-[11px] text-muted-foreground">02</span>
                      <span>Tautan WhatsApp · Self-Host Tanpa SMTP</span>
                    </div>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="font-semibold tracking-tight text-foreground">
                  Undang Pengurus via Tautan
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Bagikan tautan undangan lewat WhatsApp (dengan verifikasi email untuk akun baru di
                  SaaS, atau tanpa wajib SMTP di Self-Host) maupun lewat akun kata sandi sementara
                  sesuai 5 peran DKM.
                </p>
              </div>
            </div>

            <div className="row-span-2 grid grid-rows-subgrid gap-8 p-7 sm:p-8">
              <div aria-hidden="true" className="relative flex flex-col justify-end lg:pt-10">
                <StepNumber value={3} />
                <div className="space-y-2.5 border-b border-border pt-4 pb-6">
                  <span className="block text-sm font-medium text-foreground">
                    Verifikasi Pengawas
                  </span>
                  <div className="flex justify-between text-sm">
                    <span className="tabular-nums text-muted-foreground">46 / 50 Transaksi</span>
                    <span className="font-semibold tabular-nums text-foreground">92%</span>
                  </div>
                  <div className="relative h-2 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full w-[92%] rounded-full bg-linear-to-r from-primary to-secondary" />
                  </div>
                  <p className="pt-1 text-xs text-muted-foreground">
                    Tutup buku bulanan &amp; laporan publik siap
                  </p>
                </div>
              </div>
              <div>
                <h3 className="font-semibold tracking-tight text-foreground">
                  Catat &amp; Publikasikan Amanah
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Kelola kas ISAK 35, tutup buku bulanan, dan buka laporan publik yang terverifikasi
                  Pengawas.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
