// Package budget answers the first question a first-time buyer has:
// "On my salary, what home could I aim for?"
//
// It works backwards from take-home pay. For each product it caps the monthly
// repayment at the lender's installment-to-income limit, turns that into the
// largest loan the salary supports over the longest tenor the buyer's age
// allows, and adds the product's equity share to get a home price.
// These are planning estimates, never an approval.
package budget

import "math"

// Input is what the buyer tells us. Only MonthlyIncome is required.
type Input struct {
	MonthlyIncome  float64 `json:"monthly_income"`
	ExistingDebt   float64 `json:"existing_debt"`   // other monthly loan repayments
	Savings        float64 `json:"savings"`         // money already put aside for the deposit
	MonthlySavings float64 `json:"monthly_savings"` // how much they can save each month; defaults to 20% of income
	Age            int     `json:"age"`             // 0 when unknown
	NHFMonths      int     `json:"nhf_months"`      // months of NHF contributions
	NHFKnown       bool    `json:"nhf_known"`       // false when the buyer has not told us yet
}

// Product is the slice of a mortgage product the budget needs.
type Product struct {
	ID           string
	Name         string
	LenderName   string
	MortgageType string
	Rate         float64 // annual percent
	MaxTenor     int     // years
	MaxAge       int     // age limit at the end of the loan; 0 when not stated
	MinEquityPct float64
	MinIncome    float64
	MinLoan      float64
	MaxLoan      float64
	MaxITIPct    float64 // repayment cap as a percent of take-home; 0 uses the market default
	MinNHFMonths int     // 0 when the product has no NHF requirement
}

// Status says where the buyer stands for one product.
const (
	StatusReady    = "ready"     // salary and savings both cover it
	StatusSaveMore = "save_more" // salary covers it; the deposit needs saving
	StatusNotYet   = "not_yet"   // a hard requirement is not met yet
)

// Option is the plan for one product.
type Option struct {
	ProductID         string  `json:"product_id"`
	ProductName       string  `json:"product_name"`
	LenderName        string  `json:"lender_name"`
	MortgageType      string  `json:"mortgage_type"`
	Rate              float64 `json:"interest_rate"`
	TenorYears        int     `json:"tenor_years"`
	EquityPct         float64 `json:"equity_pct"`
	MaxMonthlyPayment float64 `json:"max_monthly_payment"`
	LoanAmount        float64 `json:"loan_amount"`
	HomePrice         float64 `json:"home_price"`
	DepositNeeded     float64 `json:"deposit_needed"`
	MonthlyRepayment  float64 `json:"monthly_repayment"`
	SavingsGap        float64 `json:"savings_gap"`
	MonthsToSave      int     `json:"months_to_save"`
	Status            string  `json:"status"`
	Reason            string  `json:"reason"`
	ReasonCode        string  `json:"reason_code,omitempty"`
}

// Result is the whole plan, best option first.
type Result struct {
	MaxMonthlyPayment float64  `json:"max_monthly_payment"`
	MonthlySavings    float64  `json:"monthly_savings"`
	Best              *Option  `json:"best,omitempty"`
	Options           []Option `json:"options"`
	ReachableCount    int      `json:"reachable_count"`
	Disclaimer        string   `json:"disclaimer"`
}

const Disclaimer = "Planning estimate from published product terms. Not a loan offer or approval — only a lender can approve a mortgage."

// Plan builds a budget for every product and ranks them.
func Plan(in Input, products []Product, defaultITIPct float64) Result {
	saving := in.MonthlySavings
	if saving <= 0 {
		saving = math.Round(in.MonthlyIncome * 0.2)
	}
	if defaultITIPct <= 0 {
		defaultITIPct = 33
	}

	res := Result{MonthlySavings: saving, Disclaimer: Disclaimer, Options: []Option{}}
	for _, p := range products {
		o := planOne(in, p, saving, defaultITIPct)
		if o.MaxMonthlyPayment > res.MaxMonthlyPayment {
			res.MaxMonthlyPayment = o.MaxMonthlyPayment
		}
		if o.Status != StatusNotYet {
			res.ReachableCount++
		}
		res.Options = append(res.Options, o)
	}
	sortOptions(res.Options)
	if len(res.Options) > 0 && res.Options[0].Status != StatusNotYet {
		best := res.Options[0]
		res.Best = &best
	}
	return res
}

func planOne(in Input, p Product, saving, defaultITIPct float64) Option {
	o := Option{
		ProductID:    p.ID,
		ProductName:  p.Name,
		LenderName:   p.LenderName,
		MortgageType: p.MortgageType,
		Rate:         p.Rate,
		EquityPct:    p.MinEquityPct,
		Status:       StatusReady,
	}

	iti := p.MaxITIPct
	if iti <= 0 {
		iti = defaultITIPct
	}
	o.MaxMonthlyPayment = round(math.Max(0, in.MonthlyIncome*iti/100-in.ExistingDebt))

	tenor := p.MaxTenor
	if tenor <= 0 {
		tenor = 20
	}
	if in.Age > 0 && p.MaxAge > 0 && in.Age+tenor > p.MaxAge {
		tenor = p.MaxAge - in.Age
	}
	o.TenorYears = tenor

	switch {
	case p.MinIncome > 0 && in.MonthlyIncome < p.MinIncome:
		return notYet(o, "min_income", "Needs a higher take-home pay")
	case p.MinNHFMonths > 0 && in.NHFKnown && in.NHFMonths < p.MinNHFMonths:
		return notYet(o, "nhf", "Needs 6+ months of NHF contributions")
	case tenor <= 0:
		return notYet(o, "age", "Loan would run past the age limit")
	case o.MaxMonthlyPayment <= 0:
		return notYet(o, "debt", "Current loan repayments use up the budget")
	}

	loan := presentValue(o.MaxMonthlyPayment, p.Rate, tenor)
	if p.MaxLoan > 0 && loan > p.MaxLoan {
		loan = p.MaxLoan
	}
	if p.MinLoan > 0 && loan < p.MinLoan {
		return notYet(o, "min_loan", "Salary supports less than this lender's smallest loan")
	}

	equity := p.MinEquityPct / 100
	if equity >= 1 {
		return notYet(o, "equity", "Product terms need checking")
	}
	price := loan / (1 - equity)
	o.LoanAmount = round(loan)
	o.HomePrice = roundTo(price, 100_000)
	o.DepositNeeded = round(o.HomePrice - o.LoanAmount)
	o.MonthlyRepayment = round(payment(o.LoanAmount, p.Rate, tenor))
	o.SavingsGap = round(math.Max(0, o.DepositNeeded-in.Savings))
	if o.SavingsGap > 0 {
		o.Status = StatusSaveMore
		o.MonthsToSave = monthsToSave(o.SavingsGap, saving)
		o.Reason = "Save toward the deposit"
		o.ReasonCode = "deposit"
	} else {
		o.Reason = "Salary and savings cover it"
	}
	if p.MinNHFMonths > 0 && !in.NHFKnown {
		o.Reason = "Needs 6+ months of NHF contributions"
		o.ReasonCode = "nhf_check"
	}
	return o
}

func notYet(o Option, code, reason string) Option {
	o.Status = StatusNotYet
	o.ReasonCode = code
	o.Reason = reason
	return o
}

// presentValue is the loan a fixed monthly payment repays over the tenor.
func presentValue(monthly, annualRate float64, years int) float64 {
	n := float64(years * 12)
	r := annualRate / 100 / 12
	if r == 0 {
		return monthly * n
	}
	return monthly * (1 - math.Pow(1+r, -n)) / r
}

// payment is the reducing-balance monthly repayment, as the calculator uses.
func payment(loan, annualRate float64, years int) float64 {
	n := float64(years * 12)
	r := annualRate / 100 / 12
	if n == 0 {
		return 0
	}
	if r == 0 {
		return loan / n
	}
	f := math.Pow(1+r, n)
	return loan * r * f / (f - 1)
}

func monthsToSave(gap, perMonth float64) int {
	if perMonth <= 0 {
		return 0
	}
	return int(math.Ceil(gap / perMonth))
}

// sortOptions puts reachable products first, then the biggest home, then the cheapest rate.
func sortOptions(opts []Option) {
	rank := map[string]int{StatusReady: 0, StatusSaveMore: 0, StatusNotYet: 1}
	less := func(a, b Option) bool {
		if rank[a.Status] != rank[b.Status] {
			return rank[a.Status] < rank[b.Status]
		}
		if a.HomePrice != b.HomePrice {
			return a.HomePrice > b.HomePrice
		}
		return a.Rate < b.Rate
	}
	for i := 1; i < len(opts); i++ {
		for j := i; j > 0 && less(opts[j], opts[j-1]); j-- {
			opts[j], opts[j-1] = opts[j-1], opts[j]
		}
	}
}

func round(v float64) float64 { return math.Round(v) }

func roundTo(v, step float64) float64 { return math.Floor(v/step) * step }
