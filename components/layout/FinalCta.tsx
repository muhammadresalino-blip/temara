import Link from "next/link";

export default function FinalCta() {
  return (
    <section aria-labelledby="mulai-heading" className="pb-16 pt-0">
      <div className="mx-auto w-full max-w-[1080px] px-5">
        <div className="rounded-[32px] bg-primary px-7 py-11 text-on-primary">
          <h2
            id="mulai-heading"
            className="max-w-[16ch] font-display text-[clamp(1.75rem,5vw,2.5rem)] font-bold leading-[1.12] tracking-tight"
          >
            Tidak perlu rapi. Mulai saja.
          </h2>
          <p className="mt-3.5 max-w-[46ch] opacity-90">
            Satu kalimat sudah cukup untuk membuka percakapan.
          </p>
          <Link
            href="/consultation"
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-on-primary bg-on-primary px-6 text-base font-semibold text-primary transition-opacity hover:opacity-90"
          >
            Mulai konsultasi
          </Link>
        </div>
      </div>
    </section>
  );
}
