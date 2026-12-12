import Link from "next/link";
import ChatPreview from "./ChatPreview";

const primaryCta =
  "inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-primary bg-primary px-6 text-base font-semibold text-on-primary transition-colors hover:border-primary-hover hover:bg-primary-hover";
const secondaryCta =
  "inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-primary bg-transparent px-6 text-base font-semibold text-primary transition-colors hover:bg-accent-soft";

export default function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="py-11 sm:py-14 min-[900px]:pb-20 min-[900px]:pt-[72px]"
    >
      <div className="mx-auto grid w-full max-w-[1080px] gap-10 px-5 min-[900px]:grid-cols-[1.1fr_0.9fr] min-[900px]:items-center min-[900px]:gap-16">
        <div>
          <h1
            id="hero-heading"
            className="max-w-[12ch] font-display text-[clamp(2.5rem,8vw,4.5rem)] font-bold leading-[1.12] tracking-tight text-text"
          >
            Kamu Bisa Mulai dengan Bercerita.
          </h1>

          <p className="mt-5 max-w-[46ch] text-lg text-muted-text sm:text-xl">
            Temara adalah ruang untuk memahami apa yang sedang kamu rasakan dan
            menemukan langkah kecil berikutnya. Gratis, tanpa akun, tanpa perlu
            menyebut namamu.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/consultation" className={primaryCta}>
              Mulai konsultasi
            </Link>
            <Link href="/education" className={secondaryCta}>
              Baca edukasi
            </Link>
          </div>

          <p className="mt-4 text-[0.9375rem] text-muted-text">
            Percakapan dengan pendamping digital. Bukan diagnosis dan bukan
            pengganti psikolog atau dokter.
          </p>
        </div>

        <ChatPreview />
      </div>
    </section>
  );
}
