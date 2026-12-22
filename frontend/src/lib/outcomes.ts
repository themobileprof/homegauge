import type { IconName } from "@/components/ui/icons";
import type { PillTone } from "@/components/ui/kit";

/** Plain-words verdicts for each eligibility outcome, with a colour and icon. */
export function outcomeBadge(outcome: string): { label: string; tone: PillTone; icon: IconName; fits: boolean } {
  switch (outcome) {
    case "likely_eligible":
      return { label: "Good fit", tone: "good", icon: "checkCircle", fits: true };
    case "potentially_eligible":
      return { label: "Possible fit", tone: "warn", icon: "check", fits: true };
    case "may_require_review":
      return { label: "Needs a look", tone: "info", icon: "user", fits: false };
    case "more_info_required":
      return { label: "Need more info", tone: "info", icon: "info", fits: false };
    case "unlikely":
      return { label: "Not yet", tone: "bad", icon: "x", fits: false };
    default:
      return { label: outcome.replaceAll("_", " "), tone: "muted", icon: "info", fits: false };
  }
}

/** Short names and icons for the readiness score parts. */
export const readinessParts: Record<string, { label: string; icon: IconName; tip: string }> = {
  salary_pattern: { label: "Steady salary", icon: "wallet", tip: "Keep salary landing in one account for 6+ months." },
  deposit_readiness: { label: "Deposit saved", icon: "piggy", tip: "Save toward 10–25% of the home price." },
  debt_iti: { label: "Low debts", icon: "coins", tip: "Clear small loans to free up your budget." },
  documentation: { label: "Papers ready", icon: "doc", tip: "Upload your checklist to raise this." },
  employment_tenure: { label: "Time in job", icon: "briefcase", tip: "Lenders like 1+ year with your employer." },
  eligibility_coverage: { label: "Loan matches", icon: "bank", tip: "More fits means more choice." },
};

export function scoreWord(total: number) {
  if (total >= 75) return "Strong";
  if (total >= 55) return "Good";
  if (total >= 35) return "Getting there";
  return "Early days";
}
