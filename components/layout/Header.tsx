import Link from "next/link";

const navLinkClass =
  "hidden min-h-11 items-center rounded-full px-3.5 text-sm font-medium text-muted-text transition-colors hover:bg-accent-soft hover:text-text min-[760px]:inline-flex";

export default function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background">
      <div className="mx-auto flex min-h-16 w-full max-w-[1080px] items-center justify-between gap-3 px-5">
        <Link
          href="/"
          aria-label="Temara, kembali ke beranda"
          className="inline-flex min-h-11 items-center font-display text-2xl font-bold tracking-tight text-primary"
        >
          Temara
        </Link>

        <nav aria-label="Navigasi utama" className="flex items-center gap-1">
          <a href="#cara" className={navLinkClass}>
            Cara kerja
          </a>
          <Link href="/privacy" className={navLinkClass}>
            Privasi
          </Link>
          <Link href="/education" className={navLinkClass}>
            Edukasi
          </Link>
          <Link
            href="/consultation"
            className="inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-primary bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:border-primary-hover hover:bg-primary-hover"
          >
            Mulai konsultasi
          </Link>
        </nav>
      </div>
    </header>
  );
}
