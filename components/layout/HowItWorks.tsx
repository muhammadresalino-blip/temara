const steps = [
  {
    title: "Ceritakan",
    text: "Mulai dari mana saja. Temara mendengarkan dan hanya bertanya seperlunya.",
  },
  {
    title: "Pahami",
    text: "Kamu mendapat ringkasan situasi dalam bahasa netral, termasuk kekuatan yang sudah kamu miliki.",
  },
  {
    title: "Coba langkah kecil",
    text: "Maksimal tiga saran yang realistis. Kamu yang memutuskan mana yang dipakai.",
  },
];

export default function HowItWorks() {
  return (
    <section id="cara" aria-labelledby="cara-heading" className="py-16">
      <div className="mx-auto w-full max-w-[1080px] px-5">
        <h2
          id="cara-heading"
          className="max-w-[20ch] font-display text-[clamp(1.75rem,5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-text"
        >
          Tiga langkah, dengan kecepatanmu sendiri
        </h2>

        <ol className="mt-9 grid gap-0 min-[800px]:grid-cols-3 min-[800px]:gap-8">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="grid grid-cols-[44px_1fr] gap-4 border-t border-border py-[22px] min-[800px]:block min-[800px]:border-t-0 min-[800px]:py-0"
            >
              <span
                aria-hidden="true"
                className="flex size-11 items-center justify-center rounded-full bg-accent-soft font-display text-lg font-bold text-primary"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="font-display text-[1.3125rem] font-bold text-text min-[800px]:mt-4">
                  {step.title}
                </h3>
                <p className="mt-1.5 max-w-[52ch] text-muted-text">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
