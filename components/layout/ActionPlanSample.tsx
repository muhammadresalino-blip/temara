const items = [
  {
    title: "Tulis isi kepala selama 5 menit sebelum tidur",
    text: "Pikiran yang dituangkan ke kertas sering terasa lebih ringan.",
  },
  {
    title: "Jeda layar 30 menit sebelum tidur",
    text: "Memberi waktu bagi tubuh untuk melambat.",
  },
  {
    title: "Ceritakan beban kerja ke satu orang tepercaya",
    text: "Sebutkan bantuan yang kamu butuhkan secara spesifik.",
  },
];

export default function ActionPlanSample() {
  return (
    <section aria-labelledby="rencana-heading" className="pb-16 pt-0">
      <div className="mx-auto grid w-full max-w-[1080px] gap-9 px-5 min-[900px]:grid-cols-[0.9fr_1.1fr] min-[900px]:items-center min-[900px]:gap-16">
        <div>
          <h2
            id="rencana-heading"
            className="max-w-[20ch] font-display text-[clamp(1.75rem,5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-text"
          >
            Hasilnya bukan tugas, hanya pilihan
          </h2>
          <p className="mt-3.5 max-w-[56ch] text-muted-text">
            Setelah bercerita, Temara menyusun rencana yang bisa kamu ubah, lewati,
            salin, atau unduh. Tidak ada yang disimpan di server setelah sesi
            selesai.
          </p>
        </div>

        <article
          aria-label="Contoh rencana tindakan"
          className="rounded-[28px] border border-border bg-surface p-[26px]"
        >
          <span className="mb-3 inline-block rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-primary">
            Contoh
          </span>
          <h3 className="font-display text-2xl font-bold text-text">
            Langkah kecil yang bisa dicoba
          </h3>
          <p className="mt-2.5 text-muted-text">
            Pikiranmu tampak paling ramai menjelang tidur, dan pekerjaan mungkin
            ikut berkontribusi.
          </p>

          {items.map((item) => (
            <div
              key={item.title}
              className="border-t border-border py-[18px] first-of-type:mt-[18px]"
            >
              <b className="block font-semibold text-text">{item.title}</b>
              <span className="mt-0.5 block text-[0.9375rem] text-muted-text">
                {item.text}
              </span>
            </div>
          ))}

          <p className="mt-1.5 border-t border-border pt-4 text-[0.9375rem] text-muted-text">
            Ini saran umum, bukan diagnosis atau pengganti bantuan profesional.
          </p>
        </article>
      </div>
    </section>
  );
}
