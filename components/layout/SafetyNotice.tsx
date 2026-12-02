export default function SafetyNotice() {
  return (
    <section
      id="keselamatan"
      aria-labelledby="keselamatan-heading"
      className="pb-16 pt-0"
    >
      <div className="mx-auto w-full max-w-[1080px] px-5">
        <div
          role="note"
          className="rounded-[20px] border-[1.5px] border-border border-l-[6px] border-l-danger bg-surface p-6"
        >
          <h2
            id="keselamatan-heading"
            className="font-display text-2xl font-bold text-text"
          >
            Jika kamu atau orang lain dalam bahaya sekarang
          </h2>
          <p className="mt-2.5 max-w-[66ch] text-muted-text">
            Hubungi layanan darurat setempat atau orang tepercaya di dekatmu, dan
            jauhi hal yang bisa melukai bila kamu bisa melakukannya dengan aman.
          </p>
          <p className="mt-2.5 max-w-[66ch] text-muted-text">
            <b className="text-text">
              Temara tidak dapat memantau atau menghubungi bantuan atas namamu.
            </b>{" "}
            Jika percakapan menunjukkan tanda bahaya, Temara akan berhenti menyusun
            rencana biasa dan mengutamakan keselamatanmu.
          </p>
        </div>
      </div>
    </section>
  );
}
