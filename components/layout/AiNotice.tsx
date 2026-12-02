export default function AiNotice() {
  return (
    <section
      aria-label="Tentang Temara"
      className="border-y border-border bg-accent-soft py-7"
    >
      <div className="mx-auto grid w-full max-w-[1080px] gap-2 px-5">
        <strong className="font-display text-lg font-bold text-text">
          Temara adalah AI, bukan tenaga kesehatan profesional.
        </strong>
        <p className="max-w-[70ch] text-muted-text">
          Temara tidak mendiagnosis, tidak meresepkan obat, dan tidak menggantikan
          layanan darurat. Untuk orang dewasa. Jika kamu butuh bantuan langsung,
          lihat bagian keselamatan di bawah.
        </p>
      </div>
    </section>
  );
}
