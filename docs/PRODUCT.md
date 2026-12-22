# HomeOwners — Product

## Positioning

HomeOwners helps people understand mortgage options in their market, estimate affordability, assess likely eligibility (salary-account based), prepare documents, and get guided help through the application process.

**Not a bank. Not a lender. Not a property marketplace (V2).**

Tagline direction: *Understand your mortgage. Know what you may qualify for. Get help getting approved.*

Primary CTA: **Check My Mortgage Eligibility**  
Secondary CTA: **Compare Mortgage Options**

## Locked MVP decisions

| Area | Decision |
|------|----------|
| Brand | HomeOwners |
| Markets | Multi-country ready; **Nigeria active** first; other countries via `countries` + product seeds (`coming_soon` stubs for GH/KE) |
| Underwriting basis | Salary account only: recognizable recurring salary credit for **6 consecutive months** |
| Employment in eligibility engine | Salaried / civil servant (salary credit). Others: learn + calculator only |
| Salary variance tolerance | ±15% of median credit (admin-configurable) |
| Payday window | Last 7 calendar days of each month (admin-configurable) |
| Accounts | Single salary domicile account for automated review |
| Currency | Per-country (`countries.currency_code`); UI formats from selected market |
| Default ITI guardrail | 35% unless product/country rule overrides |
| Interest estimate | Reducing-balance monthly; always labelled estimate |
| AI runtime | Use AI only where code cannot match quality (e.g. salary statement extraction). Eligibility, calculator, readiness, and advisor checklists are **programmatic**. |
| Workflow orchestration | **n8n** for email/escalation webhooks (not core underwriting) |
| Automation level | `suggest_only` at launch; `auto_safe` admin-toggleable |
| Customer AI chat | Not in MVP |
| Infra | No Docker; native local + managed cloud services |
| Auth | Email/password, verification, reset; cookie sessions |
| Roles | CUSTOMER, ADVISOR, ADMIN, LENDER_USER |
| Seed products (NG) | NHF (scheme), Stanbic MREIF (lender-published), commercial indicative (`needs_verification`) |
| Approval language | Never claim bank approval from automated assessment |

## Admin-configurable (CRUD)

Lenders, mortgage products, eligibility rules, document requirements, readiness weights, salary-detection settings, disclaimers/legal copy, educational content, automation level, verification status / last verified dates.

**Case operations (admin sliver):** assign / reassign advisors, advisor and homebuyer reports, case status (including terminal outcomes), and top-level approvals (expand later). Advisors handle the rest of the file.

## Regulatory stance

Automated outcomes use bands: Likely eligible / Potentially eligible / May require additional review / Unlikely to qualify / More information required.

All public legal text is admin-editable and **requires legal review before production launch**.

## Service charges (how HomeOwners earns)

HomeOwners can't take a cut of the loan, so it charges for its own help along the way.

- **Always free:** home budget, eligibility check, loan matching, papers checklist, Learn.
- **Price list:** admins manage it at `/admin/prices`. Each service has a flat price or a % of the loan
  (with a minimum and maximum), a journey stage, and a moment it's added to a file:
  when the buyer asks for an advisor, when the file goes to the bank, at the offer letter,
  or only when an advisor adds it. Services start switched off.
- **Buyer agrees first:** a charge is added at that day's price as *waiting for the buyer*. Nothing is
  owed until the buyer taps Agree on `/app/funding`; "Not now" declines it (an advisor can offer it again).
  Advisors can set a file's price before the buyer answers, make a charge free, or mark it paid
  another way, but can't agree on the buyer's behalf.
- **Payment:** the buyer's own Paystack account number, collected through TheMobileProf. Transfers are
  matched automatically, including money that arrived before the buyer agreed. Repeated webhooks are
  applied once.
- **Lender fees** (valuation, legal, processing) are listed for planning only and paid to the lender.
- Public prices: `/pricing`.
