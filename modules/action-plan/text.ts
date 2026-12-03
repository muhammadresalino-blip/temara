import type { ActionPlan } from "@/schemas/action-plan.schema";

/** Plain-text rendering used by copy and download (PRD.md §9). */
export function planToText(plan: ActionPlan): string {
  const lines: string[] = [plan.title, "", `Ringkasan: ${plan.summary}`, ""];

  if (plan.possibleFactors.length > 0) {
    lines.push("Hal yang mungkin berkontribusi:");
    plan.possibleFactors.forEach((factor) => lines.push(`- ${factor}`));
    lines.push("");
  }

  if (plan.strengths.length > 0) {
    lines.push("Kekuatan atau dukungan:");
    plan.strengths.forEach((strength) => lines.push(`- ${strength}`));
    lines.push("");
  }

  if (plan.actions.length > 0) {
    lines.push("Langkah yang bisa dicoba:");
    plan.actions.forEach((action, index) => {
      lines.push(`${index + 1}. ${action.title}`);
      lines.push(`   ${action.description}`);
    });
    lines.push("");
  }

  if (plan.selfCare.length > 0) {
    lines.push("Perawatan diri:");
    plan.selfCare.forEach((item) => lines.push(`- ${item}`));
    lines.push("");
  }

  if (plan.reflectionQuestions.length > 0) {
    lines.push("Pertanyaan refleksi (opsional):");
    plan.reflectionQuestions.forEach((question) => lines.push(`- ${question}`));
    lines.push("");
  }

  if (plan.professionalSupport) {
    lines.push(`Dukungan profesional: ${plan.professionalSupport}`, "");
  }

  lines.push(plan.disclaimer);
  return lines.join("\n");
}
