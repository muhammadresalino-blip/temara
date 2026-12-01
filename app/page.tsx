import Image from "next/image";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-background font-sans">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-between py-32 px-16">
        <Image
          className="dark:invert h-10 w-[120px]"
          src="/next.svg"
          alt="Temara logo"
          width={120}
          height={16}
          priority
        />
        <div className="flex flex-col items-center gap-6 text-center">
          <h1 className="max-w-xs text-4xl font-semibold leading-tight text-primary">
            Temara
          </h1>
          <p className="max-w-md text-lg leading-8 text-muted-text">
            Kamu bisa mulai dengan bercerita. Platform anonim untuk edukasi kesehatan
            mental dan konsultasi dukungan awal dengan AI.
          </p>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row">
          <a
            href="/consultation"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-white transition-colors hover:bg-primary-hover"
          >
            <span>Awal Konsultasi</span>
          </a>
          <a
            href="/education"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border px-5 text-text transition-colors hover:bg-accent-soft"
          >
            <span>Baca Edukasi</span>
          </a>
        </div>
        <div className="flex flex-col gap-2 text-xs muted-text">
          <span>Platform gratis · Tanpa login · Permanen anonym</span>
          <span>AI bukan pengganti profesional kesehatan</span>
        </div>
      </main>
    </div>
  );
}