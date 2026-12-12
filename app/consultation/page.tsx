"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type ChatMessage = { role: "user" | "assistant"; content: string };

type CrisisResource = {
  name: string;
  phone: string;
  region: string;
  notes?: string;
};

const MAX_MESSAGE_CHARS = 4000;

const STAGE_LABELS: Record<string, string> = {
  opening: "Memulai",
  understanding: "Mengenal ceritamu",
  exploration: "Menggali bersama",
  reflection: "Merenungkan",
  recommendation: "Langkah awal",
  action_plan: "Menyusun langkah",
  closing: "Menutup",
};

export default function ConsultationPage() {
  const router = useRouter();
  const [consented, setConsented] = useState(false);
  const [starting, setStarting] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crisis, setCrisis] = useState(false);
  const [needsAttention, setNeedsAttention] = useState(false);
  const [resources, setResources] = useState<CrisisResource[]>([]);
  const [expired, setExpired] = useState(false);
  const [stage, setStage] = useState<string>("opening");
  const [demoMode, setDemoMode] = useState(false);
  const [ruleBased, setRuleBased] = useState(false);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const userTurnCount = messages.filter(
    (message) => message.role === "user"
  ).length;
  const planReady =
    userTurnCount >= 2 &&
    (stage === "recommendation" || stage === "action_plan");

  // Keep the latest message in view without stealing focus.
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages]);

  async function startSession() {
    setStarting(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ privacyNoticeAccepted: true }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          "Sesi belum dapat dimulai. Coba lagi sebentar lagi atau baca edukasi terlebih dahulu."
        );
        return;
      }

      const opening =
        typeof data?.openingMessage === "string" && data.openingMessage.trim()
          ? data.openingMessage
          : null;

      setMessages(
        opening ? [{ role: "assistant", content: opening }] : []
      );
      setStage(
        typeof data?.consultationStage === "string"
          ? data.consultationStage
          : "opening"
      );
      setDemoMode(data?.demoMode === true);
      setRuleBased(data?.ruleBased === true);
      setConsented(true);
      setExpired(false);
      setRetryMessage(null);
      requestAnimationFrame(() => inputRef.current?.focus());
    } catch {
      setError("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setStarting(false);
    }
  }

  async function deliverMessage(text: string, appendUser: boolean) {
    if (!text || sending) return;

    if (appendUser) {
      setMessages((prev) => [...prev, { role: "user", content: text }]);
      setInput("");
    }

    setSending(true);
    setError(null);
    setRetryMessage(null);

    try {
      const response = await fetch("/api/v1/consultations/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        if (response.status === 410) {
          setExpired(true);
          setError("Sesi telah berakhir. Mulai sesi baru untuk melanjutkan.");
        } else {
          // Keep the optimistic user bubble so retry does not duplicate it.
          setRetryMessage(text);
          setError(
            data?.error?.message ??
              "Layanan konsultasi sementara tidak tersedia. Kamu tetap dapat membaca edukasi."
          );
        }
        return;
      }

      if (data?.safety?.status === "crisis") {
        setCrisis(true);
        setNeedsAttention(false);
        setResources(Array.isArray(data.resources) ? data.resources : []);
      } else if (data?.safety?.status === "needs_attention") {
        setNeedsAttention(true);
      } else {
        setNeedsAttention(false);
      }

      if (typeof data?.consultation?.stage === "string") {
        setStage(data.consultation.stage);
      }

      if (typeof data?.message === "string" && data.message.trim()) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.message },
        ]);
      }
    } catch {
      setRetryMessage(text);
      setError(
        "Koneksi terputus. Pesanmu belum terkirim. Coba lagi tanpa menulis ulang."
      );
    } finally {
      setSending(false);
    }
  }

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    await deliverMessage(text, true);
  }

  function retryLastMessage() {
    if (retryMessage) {
      void deliverMessage(retryMessage, false);
    }
  }

  async function createPlan() {
    if (planLoading) return;
    setPlanLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/v1/action-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent: "generate" }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        if (response.status === 410) {
          setExpired(true);
          setError("Sesi telah berakhir. Mulai sesi baru untuk membuat ringkasan.");
        } else {
          setError(
            data?.error?.message ??
              "Ringkasan belum dapat dibuat. Kamu tetap dapat membaca edukasi."
          );
        }
        return;
      }

      if (data?.state === "CRISIS") {
        setCrisis(true);
        setResources(Array.isArray(data.resources) ? data.resources : []);
        return;
      }

      if (data?.actionPlan) {
        // The plan only lives in this tab; it is never stored on the server.
        sessionStorage.setItem("temara_plan", JSON.stringify(data.actionPlan));
        router.push("/action-plan");
      }
    } catch {
      setError("Koneksi terputus saat membuat ringkasan. Silakan coba lagi.");
    } finally {
      setPlanLoading(false);
    }
  }

  async function endSession() {
    try {
      await fetch("/api/v1/sessions/current", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } catch {
      // Even if the request fails, drop the local view of the conversation.
    } finally {
      setConsented(false);
      setMessages([]);
      setInput("");
      setError(null);
      setCrisis(false);
      setNeedsAttention(false);
      setResources([]);
      setExpired(false);
      setStage("opening");
      setDemoMode(false);
      setRuleBased(false);
      setRetryMessage(null);
    }
  }

  return (
    <div className="flex flex-1 justify-center bg-background px-4 py-10">
      <main id="main-content" className="w-full max-w-2xl">
        <p className="text-sm font-medium text-primary">Temara</p>
        <h1 className="mt-1 text-3xl font-semibold text-text">
          Konsultasi Anonim
        </h1>
        <p className="mt-2 text-sm text-muted-text">
          Ruang dengar yang tenang dengan pendamping berbasis aturan. Bukan
          diagnosis, bukan layanan darurat.
        </p>
        <p className="mt-2 text-sm text-muted-text">
          Ingin mencoba model AI kecil langsung di perangkatmu?{" "}
          <Link href="/labs" className="font-medium text-primary underline">
            Buka Lab AI lokal (eksperimental)
          </Link>
          .
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-danger/40 bg-danger/5 p-4 text-sm text-danger"
          >
            {error}
            {retryMessage && !expired && (
              <button
                type="button"
                onClick={retryLastMessage}
                disabled={sending}
                className="mt-3 block rounded-lg bg-primary px-4 py-2 text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sending ? "Mencoba lagi..." : "Coba lagi"}
              </button>
            )}
            {expired && (
              <button
                type="button"
                onClick={startSession}
                className="mt-3 block rounded-lg bg-primary px-4 py-2 text-white hover:bg-primary-hover"
              >
                Mulai sesi baru
              </button>
            )}
          </div>
        )}

        {!consented && (
          <section className="mt-6 rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-text">
              Sebelum kamu mulai
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-text">
              <li>
                Percakapan bersifat sementara dan anonim. Kami tidak menyimpan
                riwayat chat di database.
              </li>
              <li>
                Konsultasi ini memakai pendamping berbasis aturan, bukan model AI
                generatif.
              </li>
              <li>
                Pendamping ini bukan pengganti profesional kesehatan, dokter, atau
                psikiater. Kami tidak memberikan diagnosis atau resep.
              </li>
              <li>
                Setiap sesi berakhir setelah 30 menit tidak aktif atau maksimal
                2 jam sejak dimulai.
              </li>
              <li>
                Setelah sesi berakhir, konteks percakapan dihapus dari server.
                Salin atau unduh Action Plan sebelum menutup sesi.
              </li>
              <li>
                Jangan memasukkan identitas pribadi seperti nama lengkap, alamat,
                atau nomor telepon.
              </li>
            </ul>

            <p className="mt-4 text-sm text-muted-text">
              Baca penjelasan lengkap di{" "}
              <Link
                href="/privacy"
                className="font-medium text-primary underline"
              >
                halaman Privasi &amp; Keselamatan
              </Link>
              .
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={startSession}
                disabled={starting}
                className="flex-1 rounded-lg bg-primary px-5 py-3 font-medium text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 btn-focus"
              >
                {starting ? "Menyiapkan sesi..." : "Saya mengerti, mulai"}
              </button>
              <Link
                href="/"
                className="flex-1 rounded-lg border border-border px-5 py-3 text-center text-text hover:bg-accent-soft btn-focus"
              >
                Kembali ke beranda
              </Link>
            </div>
          </section>
        )}

        {consented && (
          <section className="mt-6">
            {demoMode && (
              <div
                role="status"
                className="mb-4 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm text-text"
              >
                <span className="font-semibold text-warning">Mode demo. </span>
                Balasan konsultasi saat ini dibuat oleh simulator lokal, bukan
                model AI sungguhan. Jangan gunakan sebagai dasar keputusan medis.
              </div>
            )}

            {!demoMode && ruleBased && (
              <div
                role="status"
                className="mb-4 rounded-lg border border-border bg-accent-soft p-4 text-sm text-text"
              >
                <span className="font-semibold text-primary">
                  Pendamping berbasis aturan.{" "}
                </span>
                Balasan disusun dari aturan tetap, bukan model AI generatif.
                Gunakan sebagai ruang refleksi, bukan pengganti tenaga profesional.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-text">
                <p>Sesi aktif · otomatis berakhir setelah 30 menit tidak aktif</p>
                <span
                  aria-live="polite"
                  className="rounded-full border border-border bg-accent-soft px-2.5 py-0.5 font-medium text-primary"
                >
                  Tahap: {STAGE_LABELS[stage] ?? "Menemani"}
                </span>
              </div>
              <button
                type="button"
                onClick={endSession}
                className="rounded-lg border border-danger/50 px-3 py-1.5 text-sm text-danger hover:bg-danger/5"
              >
                Akhiri sesi
              </button>
            </div>

            <div
              ref={logRef}
              role="log"
              aria-live="polite"
              aria-label="Percakapan konsultasi"
              className="mt-3 max-h-[24rem] min-h-[12rem] space-y-3 overflow-y-auto rounded-xl border border-border bg-surface p-4"
            >
              {messages.length === 0 && (
                <p className="text-sm text-muted-text">
                  Tulis apa yang sedang kamu rasakan. Tidak ada jawaban yang
                  benar atau salah di sini.
                </p>
              )}

              {messages.map((message, index) => (
                <div
                  key={index}
                  className={
                    message.role === "user"
                      ? "ml-auto max-w-[85%] rounded-xl bg-primary px-4 py-3 text-sm text-white"
                      : "mr-auto max-w-[85%] whitespace-pre-wrap rounded-xl bg-accent-soft px-4 py-3 text-sm text-text"
                  }
                >
                  <span className="sr-only">
                    {message.role === "user" ? "Kamu: " : "Temara: "}
                  </span>
                  {message.content}
                </div>
              ))}

              {sending && (
                <p className="text-sm text-muted-text" aria-live="polite">
                  Temara sedang menulis...
                </p>
              )}
            </div>

            {crisis && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-warning/40 bg-warning/5 p-5 text-sm text-text"
              >
                <h2 className="font-semibold text-warning">
                  Kamu tidak sendirian
                </h2>
                <p className="mt-2">
                  Jika kamu berada dalam bahaya langsung, hubungi layanan darurat
                  setempat atau orang yang kamu percaya sekarang. Temara tidak dapat
                  memantau kondisimu atau menghubungi bantuan atas namamu.
                </p>

                {resources.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {resources.map((resource, index) => (
                      <li key={index}>
                        <span className="font-medium">{resource.name}</span>
                        {" — "}
                        <a
                          href={`tel:${resource.phone.replace(/[^+\d]/g, "")}`}
                          className="font-medium text-primary underline"
                        >
                          {resource.phone}
                        </a>{" "}
                        <span className="text-muted-text">
                          ({resource.region})
                        </span>
                        {resource.notes && (
                          <span className="block text-xs text-muted-text">
                            {resource.notes}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-muted-text">
                    Daftar kontak krisis untuk wilayahmu belum terverifikasi di
                    platform ini. Gunakan nomor darurat setempat atau hubungi
                    fasilitas kesehatan terdekat.
                  </p>
                )}

                <p className="mt-3 text-xs text-muted-text">
                  Action Plan biasa dinonaktifkan saat kondisi krisis terdeteksi.
                </p>
              </div>
            )}

            {needsAttention && !crisis && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-warning/40 bg-warning/5 p-5 text-sm text-text"
              >
                <h2 className="font-semibold text-warning">
                  Kami ingin memastikan kamu aman
                </h2>
                <p className="mt-2">
                  Langkah konsultasi biasa dijeda sampai kamu merasa aman. Jawab
                  pertanyaan terakhir dengan jujur. Jika kamu berada dalam bahaya
                  langsung, hubungi layanan darurat setempat atau orang yang kamu
                  percaya sekarang.
                </p>
                <p className="mt-2 text-xs text-muted-text">
                  Temara tidak dapat memantau kondisimu atau menghubungi bantuan atas
                  namamu. Ringkasan langkah dinonaktifkan selama pemeriksaan ini.
                </p>
              </div>
            )}

            <form onSubmit={sendMessage} className="mt-4">
              <label
                htmlFor="chat-input"
                className="block text-sm font-medium text-text"
              >
                Pesanmu
              </label>
              <textarea
                id="chat-input"
                ref={inputRef}
                rows={3}
                value={input}
                onChange={(event) =>
                  setInput(event.target.value.slice(0, MAX_MESSAGE_CHARS))
                }
                placeholder="Tulis tentang apa yang kamu rasakan atau hadapi..."
                className="mt-2 w-full resize-none rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text placeholder:text-muted-text"
                maxLength={MAX_MESSAGE_CHARS}
              />
              <div className="mt-1 flex justify-between text-xs text-muted-text">
                <span>Jangan masukkan identitas pribadi.</span>
                <span>
                  {input.length}/{MAX_MESSAGE_CHARS}
                </span>
              </div>

              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <button
                  type="submit"
                  disabled={sending || !input.trim() || expired}
                  className="flex-1 rounded-lg bg-primary px-5 py-3 font-medium text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {sending ? "Mengirim..." : "Kirim"}
                </button>
                <button
                  type="button"
                  onClick={createPlan}
                  disabled={planLoading || crisis || needsAttention || !planReady}
                  title={
                    planReady
                      ? undefined
                      : "Ringkasan tersedia setelah beberapa giliran dan saat tahap rekomendasi."
                  }
                  className="flex-1 rounded-lg border border-primary px-5 py-3 font-medium text-primary hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {planLoading ? "Menyusun..." : "Buat ringkasan langkah"}
                </button>
              </div>

              {!crisis && !needsAttention && !planReady && (
                <p className="mt-2 text-xs text-muted-text">
                  Ringkasan langkah tersedia setelah beberapa giliran percakapan,
                  saat kamu dan Temara sudah punya cukup konteks.
                </p>
              )}
            </form>

            <p className="mt-4 text-xs text-muted-text">
              Ringkasan hanya disimpan sementara di tab ini. Salin atau unduh
              sebelum sesi berakhir.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
