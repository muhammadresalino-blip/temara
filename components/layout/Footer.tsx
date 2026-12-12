import Link from "next/link";

const footerLinkClass =
  "inline-flex min-h-11 items-center text-muted-text underline-offset-4 transition-colors hover:text-text hover:underline";

export default function Footer() {
  return (
    <footer className="pb-12 pt-9 text-[0.9375rem] text-muted-text">
      <div className="mx-auto grid w-full max-w-[1080px] gap-2.5 px-5">
        <strong className="font-display text-xl font-bold text-text">Temara</strong>
        <p className="max-w-[70ch]">
          Platform edukasi kesehatan mental dan percakapan dukungan awal. Bukan
          layanan diagnosis, psikoterapi, atau layanan darurat.
        </p>
        <nav
          aria-label="Tautan sekunder"
          className="mt-1 flex flex-wrap gap-x-5"
        >
          <Link href="/education" className={footerLinkClass}>
            Edukasi
          </Link>
          <Link href="/privacy" className={footerLinkClass}>
            Privasi
          </Link>
          <Link href="/labs" className={footerLinkClass}>
            Lab AI lokal (eksperimental)
          </Link>
        </nav>
      </div>
    </footer>
  );
}
