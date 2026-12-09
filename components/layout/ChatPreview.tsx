"use client";

import Link from "next/link";
import { useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

const INITIAL_MESSAGES: Message[] = [
  {
    role: "user",
    content: "Akhir-akhir ini aku susah tidur dan kepikiran kerjaan terus.",
  },
  {
    role: "assistant",
    content: "Terdengar melelahkan. Kapan biasanya pikiran itu paling ramai?",
  },
  { role: "user", content: "Pas mau tidur, malam hari." },
  {
    role: "assistant",
    content:
      "Terima kasih sudah cerita. Kita cari langkah kecil yang terasa masuk akal untukmu, tanpa terburu-buru.",
  },
];

const SESSION_ERROR =
  "Layanan demo sementara tidak tersedia. Kamu tetap bisa membaca edukasi.";
const RATE_LIMIT_ERROR = "Terlalu banyak pesan. Tunggu sebentar lalu coba lagi.";

/**
 * Demo chat di landing page.
 *
 * Memakai API konsultasi yang sama dengan halaman /consultation, sehingga
 * sesi anonim, rate limit, dan pipeline keselamatan tetap berlaku. Tidak ada
 * penyimpanan di browser dan tidak ada origin eksternal.
 */
export default function ChatPreview() {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [consented, setConsented] = useState(false);

  const sessionReady = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);

  async function ensureSession(): Promise<boolean> {
    if (sessionReady.current) return true;

    const response = await fetch("/api/v1/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ privacyNoticeAccepted: true }),
    });

    if (!response.ok) return false;
    sessionReady.current = true;
    return true;
  }

  function postMessage(text: string): Promise<Response> {
    return fetch("/api/v1/consultations/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });
  }

  async function deliver(text: string) {
    setSending(true);
    setError(null);
    setMessages((previous) => [...previous, { role: "user", content: text }]);

    try {
      if (!(await ensureSession())) {
        setError(SESSION_ERROR);
        return;
      }

      let response = await postMessage(text);

      // Sesi bisa kedaluwarsa di tengah demo; mulai sesi baru lalu ulangi sekali.
      if (response.status === 410) {
        sessionReady.current = false;
        if (await ensureSession()) {
          response = await postMessage(text);
        }
      }

      if (response.status === 429) {
        setError(RATE_LIMIT_ERROR);
        return;
      }

      if (!response.ok) {
        setError(SESSION_ERROR);
        return;
      }

      const data = await response.json().catch(() => null);
      const reply = typeof data?.message === "string" ? data.message : "";

      if (!reply) {
        setError(SESSION_ERROR);
        return;
      }

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: reply },
      ]);
    } catch {
      setError("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSending(false);
      requestAnimationFrame(() => {
        const log = logRef.current;
        if (log) log.scrollTop = log.scrollHeight;
      });
    }
  }

  function submit() {
    const text = input.trim();
    if (!text || sending) return;

    if (!consented) {
      setPending(text);
      return;
    }

    setInput("");
    void deliver(text);
  }

  function agree() {
    if (!pending) return;
    const text = pending;
    setPending(null);
    setConsented(true);
    setInput("");
    void deliver(text);
  }

  return (
    <div className="w-full max-w-[460px] justify-self-center rounded-[28px] border border-border bg-surface p-[18px]">
      <div className="flex items-center gap-2.5 border-b border-border px-1.5 pb-3.5 pt-0.5 text-sm text-muted-text">
        <span className="size-2.5 flex-none rounded-full bg-primary" aria-hidden="true" />
        Percakapan sementara, dihapus saat sesi selesai
      </div>

      <div
        ref={logRef}
        role="log"
        aria-label="Contoh percakapan dengan Temara"
        aria-live="polite"
        className="flex max-h-[340px] flex-col gap-3 overflow-y-auto pb-1.5 pt-[18px]"
      >
        {messages.map((message, index) => (
          <div
            key={index}
            className={`${
              message.role === "user"
                ? "ml-auto max-w-[85%] rounded-[20px] rounded-br-md bg-primary px-4 py-3 text-base leading-normal text-on-primary"
                : "mr-auto max-w-[85%] rounded-[20px] rounded-bl-md bg-accent-soft px-4 py-3 text-base leading-normal text-text"
            } ${
              index < INITIAL_MESSAGES.length
                ? `rise rise-${index + 1}`
                : "rise"
            }`}
          >
            {message.content}
          </div>
        ))}

        {sending && (
          <div className="rise mr-auto flex max-w-[85%] items-center gap-2 rounded-[20px] rounded-bl-md bg-accent-soft px-4 py-3 text-base leading-normal text-muted-text">
            Temara sedang menulis
            <span aria-hidden="true" className="flex items-center gap-1">
              <span className="typing-dot size-1.5 rounded-full bg-current" />
              <span className="typing-dot size-1.5 rounded-full bg-current" />
              <span className="typing-dot size-1.5 rounded-full bg-current" />
            </span>
          </div>
        )}
      </div>

      {pending && (
        <div
          role="dialog"
          aria-label="Persetujuan sebelum mulai"
          className="rise mt-3 rounded-[18px] border border-border bg-background p-3 text-sm"
        >
          <p className="text-text">
            Demo ini memproses pesanmu secara sementara dan anonim, serta bukan
            pengganti tenaga profesional.{" "}
            <Link href="/privacy" className="font-medium text-primary underline">
              Pemberitahuan privasi
            </Link>
            .
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={agree}
              className="rounded-full bg-primary px-4 py-1.5 font-medium text-on-primary btn-focus"
            >
              Setuju &amp; kirim
            </button>
            <button
              type="button"
              onClick={() => setPending(null)}
              className="rounded-full border border-border px-4 py-1.5 text-text btn-focus"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="mt-3.5 flex items-center justify-between gap-2.5 rounded-full border-[1.5px] border-border py-1.5 pl-[18px] pr-1.5 text-sm text-muted-text"
      >
        <label htmlFor="landing-chat-input" className="sr-only">
          Tulis pesan untuk Temara
        </label>
        <input
          id="landing-chat-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Tulis apa saja yang ingin kamu ceritakan"
          autoComplete="off"
          maxLength={4000}
          disabled={sending}
          className="min-w-0 flex-1 bg-transparent text-text outline-none placeholder:text-muted-text"
        />
        <button
          type="submit"
          aria-label="Kirim pesan"
          disabled={sending || input.trim().length === 0}
          className="inline-flex size-10 flex-none items-center justify-center rounded-full bg-primary text-on-primary transition-transform duration-150 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 btn-focus"
        >
          &#10148;
        </button>
      </form>

      <p className="mt-2.5 text-center text-xs text-muted-text">
        Butuh ruang lebih lengkap?{" "}
        <Link href="/consultation" className="font-medium text-primary underline">
          Lanjutkan di konsultasi
        </Link>
      </p>
    </div>
  );
}
