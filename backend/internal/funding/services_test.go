package funding

import "testing"

func f(v float64) *float64 { return &v }

func TestPriceForFlat(t *testing.T) {
	p := ServicePrice{Pricing: "flat", Amount: 25000}
	if got := p.PriceFor(0); got == nil || *got != 25000 {
		t.Fatalf("flat price = %v, want 25000", got)
	}
}

func TestPriceForPercentClamps(t *testing.T) {
	p := ServicePrice{Pricing: "percent", Percent: 0.5, MinAmount: f(100000), MaxAmount: f(500000)}
	cases := []struct {
		loan, want float64
	}{
		{40_000_000, 200000},  // 0.5% of ₦40m
		{10_000_000, 100000},  // below the floor
		{200_000_000, 500000}, // above the cap
		{0, 500000},           // loan unknown → cap
	}
	for _, c := range cases {
		got := p.PriceFor(c.loan)
		if got == nil || *got != c.want {
			t.Errorf("loan %.0f: got %v, want %.0f", c.loan, got, c.want)
		}
	}
}

func TestPriceForPercentUnknownLoanNoCap(t *testing.T) {
	p := ServicePrice{Pricing: "percent", Percent: 1}
	if got := p.PriceFor(0); got != nil {
		t.Fatalf("want nil (price to be confirmed), got %v", *got)
	}
}

func TestValidate(t *testing.T) {
	ok := ServicePrice{Name: "Help", Stage: "papers", Pricing: "flat", Amount: 1000, ChargeWhen: "manual", Active: true}
	if err := ok.Validate(); err != nil {
		t.Fatalf("valid price rejected: %v", err)
	}
	bad := []ServicePrice{
		{Name: "", Stage: "papers", Pricing: "flat", Amount: 1, ChargeWhen: "manual"},
		{Name: "x", Stage: "moon", Pricing: "flat", Amount: 1, ChargeWhen: "manual"},
		{Name: "x", Stage: "papers", Pricing: "flat", Amount: 0, ChargeWhen: "manual", Active: true},
		{Name: "x", Stage: "papers", Pricing: "percent", Percent: 0, ChargeWhen: "offer", Active: true},
		{Name: "x", Stage: "papers", Pricing: "percent", Percent: 12, ChargeWhen: "offer"},
		{Name: "x", Stage: "papers", Pricing: "percent", Percent: 1, MinAmount: f(10), MaxAmount: f(5), ChargeWhen: "offer"},
		{Name: "x", Stage: "papers", Pricing: "flat", Amount: 1, ChargeWhen: "whenever"},
	}
	for i, p := range bad {
		if err := p.Validate(); err == nil {
			t.Errorf("case %d: want error", i)
		}
	}
	off := ServicePrice{Name: "Later", Stage: "home", Pricing: "flat", Amount: 0, ChargeWhen: "manual"}
	if err := off.Validate(); err != nil {
		t.Errorf("switched-off service without a price should be allowed: %v", err)
	}
}
