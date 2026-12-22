package budget

import "testing"

var nhf = Product{ID: "nhf", Name: "NHF", Rate: 6, MaxTenor: 30, MaxAge: 60, MinEquityPct: 10, MinIncome: 18000, MaxLoan: 50_000_000, MaxITIPct: 35, MinNHFMonths: 6}
var bank = Product{ID: "bank", Name: "Bank", Rate: 20, MaxTenor: 20, MaxAge: 60, MinEquityPct: 20, MinIncome: 300000, MaxLoan: 50_000_000, MaxITIPct: 35}
var mreif = Product{ID: "mreif", Name: "MREIF", Rate: 9.75, MaxTenor: 20, MaxAge: 60, MinEquityPct: 10, MinIncome: 500000, MinLoan: 10_000_000, MaxLoan: 100_000_000, MaxITIPct: 35}

func find(r Result, id string) Option {
	for _, o := range r.Options {
		if o.ProductID == id {
			return o
		}
	}
	return Option{}
}

func TestPlanSalaryToHomePrice(t *testing.T) {
	r := Plan(Input{MonthlyIncome: 800_000, Age: 28, NHFMonths: 12, NHFKnown: true}, []Product{bank, nhf}, 33)

	n := find(r, "nhf")
	if n.MaxMonthlyPayment != 280_000 {
		t.Fatalf("payment cap = %v, want 280000", n.MaxMonthlyPayment)
	}
	// 280k a month at 6% for 30 years repays about ₦46.7m.
	if n.LoanAmount < 46_000_000 || n.LoanAmount > 47_000_000 {
		t.Fatalf("NHF loan = %v", n.LoanAmount)
	}
	if n.HomePrice < 51_000_000 || n.HomePrice > 52_000_000 {
		t.Fatalf("NHF home price = %v", n.HomePrice)
	}
	if n.Status != StatusSaveMore || n.MonthsToSave == 0 {
		t.Fatalf("no savings yet should mean save_more with a timeline, got %+v", n)
	}
	if r.Best == nil || r.Best.ProductID != "nhf" {
		t.Fatalf("NHF should be the best plan, got %+v", r.Best)
	}
	b := find(r, "bank")
	if b.HomePrice >= n.HomePrice {
		t.Fatalf("a 20%% loan should buy less home than a 6%% one: bank %v nhf %v", b.HomePrice, n.HomePrice)
	}
}

func TestPlanAgeShortensTenor(t *testing.T) {
	r := Plan(Input{MonthlyIncome: 800_000, Age: 45, NHFMonths: 12, NHFKnown: true}, []Product{nhf}, 33)
	if got := find(r, "nhf").TenorYears; got != 15 {
		t.Fatalf("tenor = %d, want 15 (age limit 60)", got)
	}
}

func TestPlanGates(t *testing.T) {
	r := Plan(Input{MonthlyIncome: 200_000, NHFKnown: true}, []Product{nhf, bank, mreif}, 33)
	if o := find(r, "bank"); o.Status != StatusNotYet || o.ReasonCode != "min_income" {
		t.Fatalf("bank should need more income: %+v", o)
	}
	if o := find(r, "nhf"); o.Status != StatusNotYet || o.ReasonCode != "nhf" {
		t.Fatalf("NHF should need contributions: %+v", o)
	}
	if r.Best != nil {
		t.Fatalf("nothing reachable, best should be nil: %+v", r.Best)
	}
}

func TestPlanUnknownNHFStaysReachable(t *testing.T) {
	r := Plan(Input{MonthlyIncome: 800_000}, []Product{nhf}, 33)
	if o := find(r, "nhf"); o.Status == StatusNotYet || o.ReasonCode != "nhf_check" {
		t.Fatalf("unknown NHF should be flagged, not blocked: %+v", o)
	}
}

func TestPlanSavingsCoverDeposit(t *testing.T) {
	r := Plan(Input{MonthlyIncome: 800_000, Savings: 20_000_000, NHFMonths: 6, NHFKnown: true}, []Product{nhf}, 33)
	if o := find(r, "nhf"); o.Status != StatusReady || o.SavingsGap != 0 {
		t.Fatalf("savings should cover the deposit: %+v", o)
	}
}

func TestPlanDebtReducesBudget(t *testing.T) {
	r := Plan(Input{MonthlyIncome: 800_000, ExistingDebt: 300_000, NHFKnown: true, NHFMonths: 6}, []Product{nhf}, 33)
	if o := find(r, "nhf"); o.Status != StatusNotYet || o.ReasonCode != "debt" {
		t.Fatalf("debt above the cap should block: %+v", o)
	}
}
