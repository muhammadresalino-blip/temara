"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ActionPlanEditor from "@/components/ActionPlanEditor";
import type { ActionPlan } from "@/schemas/action-plan.schema";
import { finalizePlan, hasEdits } from "@/lib/action-plan-edits";

const STORAGE_KEY = "temara_plan";

function planToText(plan: ActionPlan): string {
  const lines: string[] = [];
  lines.push("Langkah kecil yang bisa dicoba", "");
  lines.push(`Ringkasan: ${plan.summary}`, "");
  if (plan.possibleContributors.length) {
    lines.push("Hal yang mungkin berkontribusi:");
    plan.possibleContributors.forEach((c) => lines.push(`- ${c}`));
    lines.push("");
  }
  if (plan.strengthsAndSupports.length) {
    lines.push("Kekuatan atau dukungan:");
    plan.strengthsAndSupports.forEach((c) => lines.push(`- ${c}`));
    lines.push("");
  }
  plan.priorities.slice(0, 3).forEach((p, i) => {
    lines.push(`${i + 1}. ${p.title}`);
    lines.push(`   Alasan: ${p.why}`);
    p.steps.forEach((s) => lines.push(`   - ${s}`));
    lines.push("");
  });
  if (plan.reflectionPrompts.length) {
    lines.push("Pertanyaan refleksi (opsional):");
    plan.reflectionPrompts.forEach((q) => lines.push(`- ${q}`));
    lines.push("");
  }
  if (plan.professionalSupport) {
    lines.push(`Dukungan profesional: ${plan.professionalSupport.suggestion}`);
    lines.push(plan.professionalSupport.reason, "");
  }
  lines.push(plan.disclaimer);
  return lines.join("\n");
}

export default function ActionPlanPage() {
  const [plan, setPlan] = useState<ActionPlan | null>(null);
  const [originalPlan, setOriginalPlan] = useState<ActionPlan | null>(null);
  const [draft, setDraft] = useState<ActionPlan | null>(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    let storedPlan: ActionPlan | null = null;
    try {
      storedPlan = JSON.parse(raw) as ActionPlan;
    } catch {
      storedPlan = null;
    }

    // The plan only exists in this tab's sessionStorage, which is an external
    // system to React. Hydrating it once after mount is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlan(storedPlan);
    setOriginalPlan(storedPlan);
  }, []);

  const persist = (next: ActionPlan) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const startEditing = () => {
    if (!plan) return;
    setDraft(plan);
    setEditing(true);
    setNotice(null);
  };

  const saveEdits = () => {
    if (!draft) return;
    const saved = finalizePlan(draft);
    setPlan(saved);
    setDraft(null);
    setEditing(false);
    persist(saved);
    setNotice("Perubahan disimpan di tab ini.");
  };

  const cancelEditing = () => {
    setDraft(null);
    setEditing(false);
    setNotice(null);
  };

  const revertEdits = () => {
    if (!originalPlan) return;
    setPlan(originalPlan);
    persist(originalPlan);
    setNotice("Rencana dikembalikan ke saran awal.");
  };

  const copyPlan = async () => {
    if (!plan) return;
    try {
      await navigator.clipboard.writeText(planToText(plan));
      setCopied(true);
    } catch {
      setCopied(false);
      setNotice("Tidak dapat menyalin otomatis. Pilih teks lalu salin manual.");
    }
  };

  const downloadPlan = () => {
    if (!plan) return;
    const blob = new Blob([planToText(plan)], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "temara-langkah-kecil.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!plan) {
    return (
      <div className="flex flex-1 justify-center bg-background px-4 py-16">
        <main id="main-content" className="w-full max-w-2xl text-center">
          <h1 className="text-2xl font-semibold text-primary">
            Belum ada ringkasan
          </h1>
          <p className="mt-3 text-sm text-muted-text">
            Mulai percakapan dulu, lalu pilih “Buat ringkasan langkah”.
          </p>
          <Link
            href="/consultation"
            className="mt-6 inline-block rounded-lg bg-primary px-5 py-3 text-white hover:bg-primary-hover"
          >
            Mulai konsultasi
          </Link>
        </main>
      </div>
    );
  }

  const edited = originalPlan ? hasEdits(originalPlan, plan) : false;

  return (
    <div className="flex flex-1 justify-center bg-background px-4 py-10">
      <main id="main-content" className="w-full max-w-2xl">
        <h1 className="text-2xl font-semibold text-primary">
          Langkah kecil yang bisa dicoba
        </h1>
        <p className="mt-1 text-sm text-muted-text">
          Saran umum, bukan diagnosis atau pengganti bantuan profesional.
        </p>

        <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm text-primary">
          {notice ?? ""}
        </p>

        {editing && draft ? (
          <ActionPlanEditor
            plan={draft}
            onChange={setDraft}
            onSave={saveEdits}
            onCancel={cancelEditing}
          />
        ) : (
          <>
            <section className="mt-4 rounded-xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                Ringkasan
              </h2>
              <p className="mt-2 text-text">{plan.summary}</p>
            </section>

            {plan.possibleContributors.length > 0 && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Hal yang mungkin berkontribusi
                </h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-text">
                  {plan.possibleContributors.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </section>
            )}

            {plan.strengthsAndSupports.length > 0 && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Kekuatan atau dukungan
                </h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-text">
                  {plan.strengthsAndSupports.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mt-4 space-y-3">
              {plan.priorities.slice(0, 3).map((p, i) => (
                <article
                  key={i}
                  className="rounded-xl border border-border bg-surface p-5"
                >
                  <h3 className="font-semibold text-primary">{p.title}</h3>
                  <p className="mt-1 text-sm text-muted-text">{p.why}</p>
                  <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-text">
                    {p.steps.map((s, j) => (
                      <li key={j}>{s}</li>
                    ))}
                  </ol>
                </article>
              ))}
            </section>

            {plan.reflectionPrompts.length > 0 && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Pertanyaan refleksi (opsional)
                </h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-text">
                  {plan.reflectionPrompts.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </section>
            )}

            {plan.professionalSupport && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Dukungan profesional
                </h2>
                <p className="mt-2 text-text">
                  {plan.professionalSupport.suggestion}
                </p>
                <p className="mt-1 text-sm text-muted-text">
                  {plan.professionalSupport.reason}
                </p>
              </section>
            )}

            <p
              role="note"
              className="mt-6 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm text-warning"
            >
              {plan.disclaimer}
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={startEditing}
                className="flex-1 rounded-lg border border-primary px-4 py-3 font-medium text-primary hover:bg-accent-soft"
              >
                Ubah rencana
              </button>
              <button
                type="button"
                onClick={copyPlan}
                className="flex-1 rounded-lg bg-primary px-4 py-3 text-white hover:bg-primary-hover"
              >
                {copied ? "Tersalin" : "Salin"}
              </button>
              <button
                type="button"
                onClick={downloadPlan}
                className="flex-1 rounded-lg bg-primary px-4 py-3 text-white hover:bg-primary-hover"
              >
                Unduh
              </button>
            </div>

            {edited && (
              <button
                type="button"
                onClick={revertEdits}
                className="mt-3 text-sm text-muted-text underline hover:text-text"
              >
                Kembalikan ke saran awal
              </button>
            )}

            <Link
              href="/consultation"
              className="mt-4 inline-block rounded-lg border border-border px-4 py-3 text-center text-text hover:bg-accent-soft"
            >
              Kembali ke konsultasi
            </Link>

            <p className="mt-4 text-xs text-muted-text">
              Rencana ini hanya tersimpan sementara di tab ini. Salin atau unduh
              sebelum menutup halaman.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
