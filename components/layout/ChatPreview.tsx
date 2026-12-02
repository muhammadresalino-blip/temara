const messages = [
  {
    from: "me" as const,
    text: "Akhir-akhir ini aku susah tidur dan kepikiran kerjaan terus.",
  },
  {
    from: "ai" as const,
    text: "Terdengar melelahkan. Kapan biasanya pikiran itu paling ramai?",
  },
  { from: "me" as const, text: "Pas mau tidur, malam hari." },
  {
    from: "ai" as const,
    text: "Terima kasih sudah cerita. Kita cari langkah kecil yang terasa masuk akal untukmu, tanpa terburu-buru.",
  },
];

export default function ChatPreview() {
  return (
    <div
      role="img"
      aria-label="Contoh percakapan: pengguna bercerita sulit tidur karena memikirkan pekerjaan, lalu Temara menanggapi dengan empati dan menawarkan langkah kecil."
      className="w-full max-w-[460px] justify-self-center rounded-[28px] border border-border bg-surface p-[18px]"
    >
      <div className="flex items-center gap-2.5 border-b border-border px-1.5 pb-3.5 pt-0.5 text-sm text-muted-text">
        <span className="size-2.5 flex-none rounded-full bg-primary" aria-hidden="true" />
        Percakapan sementara, dihapus saat sesi selesai
      </div>

      <div aria-hidden="true">
        <div className="flex flex-col gap-3 pb-1.5 pt-[18px]">
          {messages.map((message, index) => (
            <div
              key={index}
              className={
                message.from === "me"
                  ? `rise rise-${index + 1} ml-auto max-w-[85%] rounded-[20px] rounded-br-md bg-primary px-4 py-3 text-base leading-normal text-on-primary`
                  : `rise rise-${index + 1} mr-auto max-w-[85%] rounded-[20px] rounded-bl-md bg-accent-soft px-4 py-3 text-base leading-normal text-text`
              }
            >
              {message.text}
            </div>
          ))}
        </div>

        <div className="rise rise-5 mt-3.5 flex items-center justify-between gap-2.5 rounded-full border-[1.5px] border-border py-1.5 pl-[18px] pr-1.5 text-sm text-muted-text">
          Tulis apa saja yang ingin kamu ceritakan
          <span className="inline-flex size-10 flex-none items-center justify-center rounded-full bg-primary text-on-primary">
            &#10148;
          </span>
        </div>
      </div>
    </div>
  );
}
