"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ActionPlanEditor from "@/components/ActionPlanEditor";
import type { ActionPlan } from "@/schemas/action-plan.schema";
import { finalizePlan, hasEdits } from "@/lib/action-plan-edits";
import {
  ACTION_PLAN_STORAGE_KEY,
  parseStoredPlan,
} from "@/modules/action-plan/storage";
import { planToText } from "@/modules/action-plan/text";

export default function ActionPlanPage() {
  const [plan, setPlan] = useState<ActionPlan | null>(null);
  const [originalPlan, setOriginalPlan] = useState<ActionPlan | null>(null);
  const [draft, setDraft] = useState<ActionPlan | null>(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const result = parseStoredPlan(
      sessionStorage.getItem(ACTION_PLAN_STORAGE_KEY)
    );

    if (result.status === "empty") return;

    if (result.status === "invalid") {
      sessionStorage.removeItem(ACTION_PLAN_STORAGE_KEY);
      // sessionStorage is an external system to React and is read once here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotice(
        "Rencana yang tersimpan tidak dapat dibaca. Silakan buat ringkasan baru dari konsultasi."
      );
      return;
    }

    if (result.migrated) {
      sessionStorage.setItem(
        ACTION_PLAN_STORAGE_KEY,
        JSON.stringify(result.plan)
      );
      setNotice("Rencana lama berhasil diperbarui ke format baru.");
    }

    setPlan(result.plan);
    setOriginalPlan(result.plan);
  }, []);

  const persist = (next: ActionPlan) => {
    sessionStorage.setItem(ACTION_PLAN_STORAGE_KEY, JSON.stringify(next));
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
          {notice && (
            <p
              role="status"
              className="mt-3 rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm text-warning"
            >
              {notice}
            </p>
          )}
          <Link
            href="/consultation"
            className="mt-6 inline-block rounded-lg bg-primary px-5 py-3 text-white hover:bg-primary-hover btn-focus"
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
        <h1 className="text-2xl font-semibold text-primary">{plan.title}</h1>
        <p className="mt-1 text-sm text-muted-text">
          Saran umum, bukan diagnosis atau pengganti bantuan profesional.
        </p>

        <p
          role="status"
          aria-live="polite"
          className="mt-3 min-h-5 text-sm text-primary"
        >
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

            {plan.possibleFactors.length > 0 && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Hal yang mungkin berkontribusi
                </h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-text">
                  {plan.possibleFactors.map((factor, index) => (
                    <li key={index}>{factor}</li>
                  ))}
                </ul>
              </section>
            )}

            {plan.strengths.length > 0 && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Kekuatan atau dukungan
                </h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-text">
                  {plan.strengths.map((strength, index) => (
                    <li key={index}>{strength}</li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mt-4 space-y-3">
              {plan.actions.slice(0, 3).map((action, index) => (
                <article
                  key={index}
                  className="rounded-xl border border-border bg-surface p-5"
                >
                  <h2 className="font-semibold text-primary">
                    {index + 1}. {action.title}
                  </h2>
                  <p className="mt-2 text-sm text-text">{action.description}</p>
                </article>
              ))}
            </section>

            {plan.selfCare.length > 0 && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Perawatan diri
                </h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-text">
                  {plan.selfCare.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            {plan.reflectionQuestions.length > 0 && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Pertanyaan refleksi (opsional)
                </h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-text">
                  {plan.reflectionQuestions.map((question, index) => (
                    <li key={index}>{question}</li>
                  ))}
                </ul>
              </section>
            )}

            {plan.professionalSupport && (
              <section className="mt-4 rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-text">
                  Dukungan profesional
                </h2>
                <p className="mt-2 text-text">{plan.professionalSupport}</p>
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
