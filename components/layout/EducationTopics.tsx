const topics = [
  "Stres",
  "Emosi",
  "Tidur",
  "Relasi",
  "Kebiasaan sehat",
  "Mencari bantuan",
];

export default function EducationTopics() {
  return (
    <section id="edukasi" aria-labelledby="edukasi-heading" className="py-16">
      <div className="mx-auto w-full max-w-[1080px] px-5">
        <h2
          id="edukasi-heading"
          className="max-w-[20ch] font-display text-[clamp(1.75rem,5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-text"
        >
          Ingin membaca dulu? Silakan
        </h2>
        <p className="mt-3.5 max-w-[56ch] text-muted-text">
          Artikel edukasi tersedia tanpa login. Setiap artikel ditandai sebagai
          edukatif, mencantumkan sumber tepercaya, dan memuat tanggal peninjauan.
        </p>

        <ul className="mt-8 flex flex-wrap gap-2.5">
          {topics.map((topic) => (
            <li
              key={topic}
              className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-border bg-surface px-[18px] py-2.5 font-medium text-text"
            >
              {topic}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
