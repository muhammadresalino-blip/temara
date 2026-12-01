"use client";

import type { ActionPlan } from "@/schemas/action-plan.schema";
import {
  PLAN_EDIT_LIMITS,
  appendPriority,
  appendStep,
  removePriority,
  removeStep,
  updatePriorityFields,
  updateStep,
  updateSummary,
} from "@/lib/action-plan-edits";

type Props = {
  plan: ActionPlan;
  onChange: (plan: ActionPlan) => void;
  onSave: () => void;
  onCancel: () => void;
};

/**
 * In-tab editor for the Action Plan. All values stay in React state until the
 * user saves; nothing is sent to the server (PRD.md §12).
 */
export default function ActionPlanEditor({
  plan,
  onChange,
  onSave,
  onCancel,
}: Props) {
  const canAddPriority = plan.priorities.length < PLAN_EDIT_LIMITS.maxPriorities;

  return (
    <div className="mt-6">
      <p className="rounded-lg border border-border bg-accent-soft p-4 text-sm text-text">
        Ubah kata-katanya agar terasa pas untukmu. Rencana ini hanya tersimpan di
        tab ini dan tidak dikirim ke server.
      </p>

      <div className="mt-5">
        <label
          htmlFor="plan-summary"
          className="block text-sm font-medium text-text"
        >
          Ringkasan
        </label>
        <textarea
          id="plan-summary"
          rows={3}
          value={plan.summary}
          maxLength={PLAN_EDIT_LIMITS.summary}
          onChange={(event) => onChange(updateSummary(plan, event.target.value))}
          className="mt-2 w-full resize-none rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text"
        />
        <p className="mt-1 text-right text-xs text-muted-text">
          {plan.summary.length}/{PLAN_EDIT_LIMITS.summary}
        </p>
      </div>

      <div className="mt-5 space-y-4">
        {plan.priorities.map((priority, priorityIndex) => (
          <fieldset
            key={priorityIndex}
            className="rounded-xl border border-border bg-surface p-5"
          >
            <legend className="px-1 text-sm font-semibold text-primary">
              Prioritas {priorityIndex + 1}
            </legend>

            <label
              htmlFor={`priority-title-${priorityIndex}`}
              className="mt-2 block text-sm font-medium text-text"
            >
              Judul langkah
            </label>
            <input
              id={`priority-title-${priorityIndex}`}
              type="text"
              value={priority.title}
              maxLength={PLAN_EDIT_LIMITS.title}
              placeholder="Contoh: Atur ulang jam tidur"
              onChange={(event) =>
                onChange(
                  updatePriorityFields(plan, priorityIndex, {
                    title: event.target.value,
                  })
                )
              }
              className="mt-2 w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-text"
            />

            <label
              htmlFor={`priority-why-${priorityIndex}`}
              className="mt-3 block text-sm font-medium text-text"
            >
              Kenapa langkah ini membantu
            </label>
            <textarea
              id={`priority-why-${priorityIndex}`}
              rows={2}
              value={priority.why}
              maxLength={PLAN_EDIT_LIMITS.why}
              onChange={(event) =>
                onChange(
                  updatePriorityFields(plan, priorityIndex, {
                    why: event.target.value,
                  })
                )
              }
              className="mt-2 w-full resize-none rounded-lg border border-border bg-surface px-4 py-2 text-sm text-text"
            />

            <p className="mt-4 text-sm font-medium text-text">Langkah</p>
            <ul className="mt-2 space-y-2">
              {priority.steps.map((step, stepIndex) => (
                <li key={stepIndex} className="flex items-start gap-2">
                  <input
                    type="text"
                    value={step}
                    maxLength={PLAN_EDIT_LIMITS.step}
                    aria-label={`Langkah ${stepIndex + 1} untuk prioritas ${
                      priorityIndex + 1
                    }`}
                    onChange={(event) =>
                      onChange(
                        updateStep(
                          plan,
                          priorityIndex,
                          stepIndex,
                          event.target.value
                        )
                      )
                    }
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChange(removeStep(plan, priorityIndex, stepIndex))
                    }
                    disabled={priority.steps.length <= 1}
                    className="shrink-0 rounded-lg border border-danger/50 px-3 py-2 text-sm text-danger hover:bg-danger/5 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex flex-wrap justify-between gap-2">
              <button
                type="button"
                onClick={() => onChange(appendStep(plan, priorityIndex))}
                disabled={
                  priority.steps.length >= PLAN_EDIT_LIMITS.maxStepsPerPriority
                }
                className="rounded-lg border border-border px-3 py-2 text-sm text-text hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-40"
              >
                Tambah langkah
              </button>
              <button
                type="button"
                onClick={() => onChange(removePriority(plan, priorityIndex))}
                disabled={plan.priorities.length <= 1}
                className="rounded-lg border border-danger/50 px-3 py-2 text-sm text-danger hover:bg-danger/5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Hapus prioritas
              </button>
            </div>
          </fieldset>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(appendPriority(plan))}
        disabled={!canAddPriority}
        className="mt-4 rounded-lg border border-border px-4 py-2 text-sm text-text hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-40"
      >
        Tambah prioritas
      </button>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onSave}
          className="flex-1 rounded-lg bg-primary px-4 py-3 font-medium text-white hover:bg-primary-hover"
        >
          Simpan perubahan
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-lg border border-border px-4 py-3 text-text hover:bg-accent-soft"
        >
          Batalkan
        </button>
      </div>
    </div>
  );
}
