/**
 * Pre-disbursement journey for salaried first-time homebuyers.
 * HomeOwners ends at lender-ready / submitted — not post-loan servicing.
 * Fund & settle collects pre-disbursement fees via Paystack DVA.
 */

export const JOURNEY_PHASES = [
  {
    id: "qualify",
    title: "Qualify",
    summary: "Check eligibility and pick a salary-fit product.",
  },
  {
    id: "get_ready",
    title: "Get ready",
    summary: "Documents, equity gap, and known processing costs.",
  },
  {
    id: "fund_settle",
    title: "Fund & settle",
    summary: "Agree to and pay any HomeOwners service fees. Lender fees are paid to the lender.",
  },
  {
    id: "submit",
    title: "Submit",
    summary: "Advisor hands a lender-ready file for underwriting and disbursement.",
  },
] as const;

export type JourneyPhaseId = (typeof JOURNEY_PHASES)[number]["id"];

export type JourneyInput = {
  assessmentCompleted: boolean;
  hasLikelyProduct: boolean;
  preferredProductId?: string | null;
  requiredDocs: number;
  acceptedRequiredDocs: number;
  sentBackDocs: number;
  caseStatus?: string | null;
  fundingSettled?: boolean;
  fundingEnabled?: boolean;
  /** Service charges waiting for the buyer's yes or no. */
  chargesAwaiting?: number;
  /** Agreed charges not yet paid. */
  fundingOutstanding?: number;
};

export type JourneyPhaseState = {
  id: JourneyPhaseId;
  title: string;
  summary: string;
  locked?: boolean;
  state: "done" | "current" | "upcoming" | "locked";
};

export function deriveJourney(input: JourneyInput): {
  phases: JourneyPhaseState[];
  currentId: JourneyPhaseId;
  nextHint: string;
} {
  const docsReady =
    input.requiredDocs > 0 &&
    input.acceptedRequiredDocs === input.requiredDocs &&
    input.sentBackDocs === 0;

  const qualifyDone = input.assessmentCompleted && (input.hasLikelyProduct || Boolean(input.preferredProductId));
  const readyDone = qualifyDone && docsReady && Boolean(input.preferredProductId);
  const fundingUnlocked = Boolean(input.preferredProductId);
  const fundingDone = Boolean(input.fundingSettled);

  const status = input.caseStatus || "";
  const submitDone = ["SUBMITTED_TO_LENDER", "LENDER_REVIEW", "APPROVED", "REJECTED", "COMPLETED"].includes(status);

  let currentId: JourneyPhaseId = "qualify";
  if (submitDone || status === "READY_FOR_SUBMISSION") currentId = "submit";
  else if (readyDone && fundingUnlocked && !fundingDone) currentId = "fund_settle";
  else if (readyDone && (fundingDone || !fundingUnlocked)) currentId = "submit";
  else if (qualifyDone) currentId = "get_ready";
  else currentId = "qualify";

  const phases: JourneyPhaseState[] = JOURNEY_PHASES.map((p) => {
    if (p.id === "qualify") {
      return { ...p, state: qualifyDone ? "done" : currentId === "qualify" ? "current" : "upcoming" };
    }
    if (p.id === "get_ready") {
      return {
        ...p,
        state: readyDone || submitDone || currentId === "fund_settle" || currentId === "submit" ? "done" : currentId === "get_ready" ? "current" : "upcoming",
      };
    }
    if (p.id === "fund_settle") {
      if (!fundingUnlocked) {
        return { ...p, locked: true, state: "locked" };
      }
      return {
        ...p,
        state: fundingDone || submitDone ? "done" : currentId === "fund_settle" ? "current" : "upcoming",
      };
    }
    return {
      ...p,
      state: submitDone ? "done" : currentId === "submit" ? "current" : "upcoming",
    };
  });

  let nextHint = "Start with eligibility for salaried first-time buyers.";
  if (currentId === "qualify" && !input.assessmentCompleted) {
    nextHint = "Complete eligibility so we can match salary-fit products.";
  } else if (currentId === "qualify") {
    nextHint = "Choose a product that fits your salary profile.";
  } else if (currentId === "get_ready" && input.sentBackDocs > 0) {
    nextHint = "Replace the documents your advisor sent back.";
  } else if (currentId === "get_ready" && input.acceptedRequiredDocs < input.requiredDocs) {
    nextHint = "Upload remaining required documents for this product.";
  } else if (currentId === "get_ready") {
    nextHint = "Confirm product, equity readiness, and documents with your advisor.";
  } else if (currentId === "fund_settle") {
    nextHint = "Buyer to agree to and pay outstanding HomeOwners service fees.";
  } else if (currentId === "submit" && status === "READY_FOR_SUBMISSION") {
    nextHint = "Your file is ready — admin will release it to a lender for underwriting.";
  } else if (currentId === "submit" && !submitDone) {
    nextHint = "Your advisor is preparing the file for lender submission (pre-disbursement).";
  } else if (submitDone) {
    nextHint = "With the lender for underwriting. Watch for anything still needed before disbursement.";
  }

  return { phases, currentId, nextHint };
}

export type ReadinessCost = {
  key: string;
  label: string;
  amount: number | null;
  note: string;
  when: "before_approval" | "at_offer" | "before_disbursement";
};

/** Build display-only pre-disbursement cost list from product fees (fallback when funding API not loaded). */
export function readinessCostsFromProduct(p: {
  processing_fee?: number | null;
  valuation_fee?: number | null;
  legal_fee?: number | null;
  min_equity_pct?: number | null;
}): ReadinessCost[] {
  const items: ReadinessCost[] = [
    {
      key: "equity",
      label: "Equity / deposit",
      amount: null,
      note:
        p.min_equity_pct != null
          ? `Plan for about ${p.min_equity_pct}% of the property price before disbursement (vendor/lender path — not through HomeOwners yet).`
          : "Confirm the equity % with the lender for this product.",
      when: "before_disbursement",
    },
  ];
  if (p.valuation_fee != null && p.valuation_fee > 0) {
    items.push({
      key: "valuation",
      label: "Valuation fee",
      amount: p.valuation_fee,
      note: "Usually paid to an approved valuer during underwriting, before disbursement.",
      when: "before_approval",
    });
  } else {
    items.push({
      key: "valuation",
      label: "Valuation fee",
      amount: null,
      note: "Amount is set by the lender’s approved valuers — confirm before booking.",
      when: "before_approval",
    });
  }
  if (p.legal_fee != null && p.legal_fee > 0) {
    items.push({
      key: "legal",
      label: "Legal / search fees",
      amount: p.legal_fee,
      note: "Title search, perfection, and related legal costs — pre-disbursement.",
      when: "before_approval",
    });
  }
  if (p.processing_fee != null && p.processing_fee > 0) {
    items.push({
      key: "processing",
      label: "Processing / originating fee",
      amount: p.processing_fee,
      note: "Often due at offer acceptance — still before disbursement. Confirm with the lender.",
      when: "at_offer",
    });
  }
  items.push({
    key: "repayment_setup",
    label: "Repayment mandate setup",
    amount: null,
    note: "Salary domicile and/or direct debit / GSI is usually a condition precedent to disbursement — arranged with the mortgage bank, not via HomeOwners.",
    when: "before_disbursement",
  });
  return items;
}

export type FundingSnapshot = {
  enabled: boolean;
  paystack_public_key?: string;
  account: {
    account_number: string;
    account_name: string;
    bank_name: string;
    bank_slug: string;
    currency_code: string;
    status: string;
  } | null;
  obligations: {
    id: string;
    obligation_key: string;
    label: string;
    amount: number | null;
    amount_received: number;
    due_phase: string;
    collectable: boolean;
    status: string;
    note: string;
    kind: "lender_fee" | "service";
    service_key?: string;
    agreed_at?: string;
  }[];
  movements: {
    id: string;
    amount: number;
    paystack_reference: string;
    created_at: string;
  }[];
  total_due: number;
  total_received: number;
  total_outstanding: number;
  all_settled: boolean;
  awaiting_agreement: number;
  preferred_product_name?: string;
};

/** Short labels and icons for the buyer's four-step path. */
export const BUYER_PATH: Record<JourneyPhaseId, { title: string; icon: "checkCircle" | "doc" | "coins" | "key" }> = {
  qualify: { title: "Check", icon: "checkCircle" },
  get_ready: { title: "Papers", icon: "doc" },
  fund_settle: { title: "Fees", icon: "coins" },
  submit: { title: "Bank", icon: "key" },
};

export type BuyerNextStep = {
  icon: "calculator" | "bank" | "alert" | "upload" | "coins" | "user" | "key" | "clock";
  title: string;
  sub: string;
  href?: string;
  cta?: string;
};

/**
 * The one thing a buyer should do next. The dashboard shows only this as a
 * call to action, so a beginner never has to work out what comes next.
 */
export function buyerNextStep(
  input: JourneyInput & { assessmentId?: string | null; lenderName?: string | null; uploadedRequiredDocs?: number },
): BuyerNextStep {
  const status = input.caseStatus || "";
  // A fee waiting for the buyer's yes or no comes first: it's their decision.
  const awaiting = input.chargesAwaiting ?? 0;
  if (awaiting > 0) {
    return {
      icon: "coins",
      title: awaiting === 1 ? "Approve a service fee" : `Approve ${awaiting} service fees`,
      sub: "See the price first. You owe nothing until you agree.",
      href: "/app/funding",
      cta: "Review",
    };
  }
  if (!input.assessmentCompleted) {
    return { icon: "calculator", title: "See what you can afford", sub: "2 minutes. Tap your answers.", href: "/app/assessment", cta: "Start my check" };
  }
  const pay: BuyerNextStep | null =
    input.fundingEnabled && (input.fundingOutstanding ?? 0) > 0
      ? { icon: "coins", title: "Pay for your HomeOwners help", sub: "By bank transfer, to your own account number.", href: "/app/funding", cta: "See fees" }
      : null;
  if (["SUBMITTED_TO_LENDER", "LENDER_REVIEW"].includes(status)) {
    return (
      pay ?? {
        icon: "key",
        title: `Your file is with ${input.lenderName || "the lender"}`,
        sub: "They're reviewing it. We'll show anything they need here.",
      }
    );
  }
  if (["APPROVED", "REJECTED", "COMPLETED", "CANCELLED"].includes(status)) {
    return pay ?? { icon: "user", title: "Your lender has decided", sub: "Your advisor will talk you through the next step." };
  }
  if (!input.preferredProductId) {
    return input.hasLikelyProduct
      ? { icon: "bank", title: "Pick your loan", sub: "We found loans that could fit you.", href: input.assessmentId ? `/app/assessment/${input.assessmentId}/results` : "/app/assessment", cta: "See my matches" }
      : { icon: "calculator", title: "Let's find a path", sub: "No fit yet. Update your answers or see what to work on.", href: input.assessmentId ? `/app/assessment/${input.assessmentId}/results` : "/app/assessment", cta: "See my results" };
  }
  if (input.sentBackDocs > 0) {
    return {
      icon: "alert",
      title: `Fix ${input.sentBackDocs} paper${input.sentBackDocs === 1 ? "" : "s"}`,
      sub: "Your advisor asked for a new copy.",
      href: "/app/documents",
      cta: "Fix now",
    };
  }
  const uploaded = input.uploadedRequiredDocs ?? input.acceptedRequiredDocs;
  if (input.requiredDocs === 0 || uploaded < input.requiredDocs) {
    return {
      icon: "upload",
      title: "Upload your papers",
      sub: input.requiredDocs ? `${uploaded} of ${input.requiredDocs} uploaded` : "A short checklist for your loan.",
      href: "/app/documents",
      cta: "Open checklist",
    };
  }
  if (input.acceptedRequiredDocs < input.requiredDocs) {
    return { icon: "clock", title: "Your advisor is checking your papers", sub: "Usually 1–2 working days. We'll flag anything to fix.", href: "/app/documents", cta: "View papers" };
  }
  if (pay) return pay;
  return { icon: "clock", title: "Your advisor is preparing your file", sub: "Nothing to do right now. We'll tell you when it goes to the bank." };
}
