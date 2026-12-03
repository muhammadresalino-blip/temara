"use client";

import type { ActionPlan } from "@/schemas/action-plan.schema";
import {
  PLAN_EDIT_LIMITS,
  appendAction,
  removeAction,
  updateActionFields,
  updateSummary,
  updateTitle,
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
  const canAddAction = plan.actions.length < PLAN_EDIT_LIMITS.maxActions;

  return (
    <div className="mt-6">
      <p className="rounded-lg border border-border bg-accent-soft p-4 text-sm text-text">
        Ubah kata-katanya agar terasa pas untukmu. Rencana ini hanya tersimpan di
        tab ini dan tidak dikirim ke server.
      </p>

      <div className="mt-5">
        <label
          htmlFor="plan-title"
          className="block text-sm font-medium text-text"
        >
          Judul rencana
        </label>
        <input
          id="plan-title"
          type="text"
          value={plan.title}
          maxLength={PLAN_EDIT_LIMITS.title}
          onChange={(event) => onChange(updateTitle(plan, event.target.value))}
          className="mt-2 w-full rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text"
        />
      </div>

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
        {plan.actions.map((action, actionIndex) => (
          <fieldset
            key={actionIndex}
            className="rounded-xl border border-border bg-surface p-5"
          >
            <legend className="px-1 text-sm font-semibold text-primary">
              Langkah {actionIndex + 1}
            </legend>

            <label
              htmlFor={`action-title-${actionIndex}`}
              className="mt-2 block text-sm font-medium text-text"
            >
              Judul langkah
            </label>
            <input
              id={`action-title-${actionIndex}`}
              type="text"
              value={action.title}
              maxLength={PLAN_EDIT_LIMITS.actionTitle}
              placeholder="Contoh: Atur ulang jam tidur"
              onChange={(event) =>
                onChange(
                  updateActionFields(plan, actionIndex, {
                    title: event.target.value,
                  })
                )
              }
              className="mt-2 w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-text"
            />

            <label
              htmlFor={`action-description-${actionIndex}`}
              className="mt-3 block text-sm font-medium text-text"
            >
              Penjelasan singkat
            </label>
            <textarea
              id={`action-description-${actionIndex}`}
              rows={3}
              value={action.description}
              maxLength={PLAN_EDIT_LIMITS.actionDescription}
              onChange={(event) =>
                onChange(
                  updateActionFields(plan, actionIndex, {
                    description: event.target.value,
                  })
                )
              }
              className="mt-2 w-full resize-none rounded-lg border border-border bg-surface px-4 py-2 text-sm text-text"
            />
            <p className="mt-1 text-right text-xs text-muted-text">
              {action.description.length}/{PLAN_EDIT_LIMITS.actionDescription}
            </p>

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => onChange(removeAction(plan, actionIndex))}
                disabled={plan.actions.length <= 1}
                className="rounded-lg border border-danger/50 px-3 py-2 text-sm text-danger hover:bg-danger/5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Hapus langkah
              </button>
            </div>
          </fieldset>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(appendAction(plan))}
        disabled={!canAddAction}
        className="mt-4 rounded-lg border border-border px-4 py-2 text-sm text-text hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-40"
      >
        Tambah langkah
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
