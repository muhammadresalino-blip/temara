import { isDemoMode, isRuleBasedMode } from "@/ai/provider-config";

export default function AiNotice() {
  const demoMode = isDemoMode();
  const ruleBased = isRuleBasedMode();

  return (
    <section
      aria-label="Tentang Temara"
      className="border-y border-border bg-accent-soft py-7"
    >
      <div className="mx-auto grid w-full max-w-[1080px] gap-2 px-5">
        <strong className="font-display text-lg font-bold text-text">
          Temara adalah pendamping digital, bukan tenaga kesehatan profesional.
        </strong>
        <p className="max-w-[70ch] text-muted-text">
          Temara tidak mendiagnosis, tidak meresepkan obat, dan tidak menggantikan
          layanan darurat. Untuk orang dewasa. Jika kamu butuh bantuan langsung,
          lihat bagian keselamatan di bawah.
        </p>
        {demoMode && (
          <p className="max-w-[70ch] text-sm font-medium text-warning">
            Mode demo: balasan konsultasi dibuat oleh simulator lokal, bukan model
            AI sungguhan.
          </p>
        )}
        {!demoMode && ruleBased && (
          <p className="max-w-[70ch] text-sm font-medium text-primary">
            Saat ini Temara memakai pendamping berbasis aturan: balasan disusun
            dari aturan tetap, bukan model AI generatif.
          </p>
        )}
      </div>
    </section>
  );
}
