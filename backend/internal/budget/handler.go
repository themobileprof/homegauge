package budget

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/homegauge/homegauge/backend/internal/countries"
	"github.com/homegauge/homegauge/backend/internal/mortgages"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

type Handler struct {
	mortgages  *mortgages.Service
	countries  *countries.Service
	defaultITI float64
}

func NewHandler(m *mortgages.Service, c *countries.Service, defaultITI float64) *Handler {
	return &Handler{mortgages: m, countries: c, defaultITI: defaultITI}
}

// RegisterRoutes mounts the public budget endpoint: no account is needed to see what a salary can buy.
func (h *Handler) RegisterRoutes(rg *gin.RouterGroup) {
	rg.POST("/home-budget", h.HomeBudget)
}

type request struct {
	Input
	CountryCode string `json:"country_code"`
}

func (h *Handler) HomeBudget(c *gin.Context) {
	var req request
	if err := c.ShouldBindJSON(&req); err != nil || req.MonthlyIncome <= 0 {
		httpx.BadRequest(c, "Enter your monthly take-home pay.")
		return
	}
	if req.Age < 0 || req.Age > 100 || req.ExistingDebt < 0 || req.Savings < 0 || req.MonthlySavings < 0 {
		httpx.BadRequest(c, "Check the numbers you entered.")
		return
	}
	ctx := c.Request.Context()
	country := strings.ToUpper(strings.TrimSpace(req.CountryCode))
	if country == "" {
		country = "NG"
	}
	iti := h.defaultITI
	if ct, err := h.countries.Get(ctx, country); err == nil && ct != nil && ct.DefaultITIPct > 0 {
		iti = ct.DefaultITIPct
	}
	products, err := h.loadProducts(ctx, country)
	if err != nil {
		httpx.Internal(c, "Could not load mortgage products.")
		return
	}
	c.JSON(http.StatusOK, Plan(req.Input, products, iti))
}

func (h *Handler) loadProducts(ctx context.Context, country string) ([]Product, error) {
	rows, err := h.mortgages.ListProducts(ctx, country)
	if err != nil {
		return nil, err
	}
	out := make([]Product, 0, len(rows))
	for _, p := range rows {
		rules, err := h.mortgages.RulesForEngine(ctx, p.ID)
		if err != nil {
			return nil, err
		}
		out = append(out, fromProduct(p, rules))
	}
	return out, nil
}

// fromProduct reads product fields first, then lets active rules tighten them,
// so the budget matches what the eligibility check will test later.
func fromProduct(p mortgages.Product, rules []mortgages.ProductRule) Product {
	b := Product{
		ID:           p.ID.String(),
		Name:         p.Name,
		LenderName:   p.LenderName,
		MortgageType: p.MortgageType,
		MaxTenor:     deref(p.MaxTenorYears),
		MaxAge:       deref(p.MaxAge),
		MinEquityPct: derefF(p.MinEquityPct),
		MinIncome:    derefF(p.MinIncome),
		MinLoan:      derefF(p.MinLoanAmount),
		MaxLoan:      derefF(p.MaxLoanAmount),
	}
	switch {
	case p.InterestRate != nil:
		b.Rate = *p.InterestRate
	case p.InterestRateMin != nil && p.InterestRateMax != nil:
		b.Rate = (*p.InterestRateMin + *p.InterestRateMax) / 2
	case p.InterestRateMin != nil:
		b.Rate = *p.InterestRateMin
	}
	for _, r := range rules {
		if !r.Active {
			continue
		}
		v, ok := number(r.Value)
		if !ok {
			continue
		}
		switch r.Field + ":" + r.Operator {
		case "iti_pct:lte":
			b.MaxITIPct = v
		case "nhf_contributor_months:gte":
			b.MinNHFMonths = int(v)
		case "monthly_income:gte":
			b.MinIncome = max(b.MinIncome, v)
		case "equity_pct:gte":
			b.MinEquityPct = max(b.MinEquityPct, v)
		case "loan_amount:gte":
			b.MinLoan = max(b.MinLoan, v)
		case "loan_amount:lte":
			if b.MaxLoan == 0 || v < b.MaxLoan {
				b.MaxLoan = v
			}
		case "age:lte":
			if b.MaxAge == 0 || int(v) < b.MaxAge {
				b.MaxAge = int(v)
			}
		}
	}
	return b
}

func number(raw json.RawMessage) (float64, bool) {
	var v float64
	if err := json.Unmarshal(raw, &v); err == nil {
		return v, true
	}
	var s string
	if err := json.Unmarshal(raw, &s); err == nil {
		if err := json.Unmarshal([]byte(s), &v); err == nil {
			return v, true
		}
	}
	return 0, false
}

func deref(p *int) int {
	if p == nil {
		return 0
	}
	return *p
}

func derefF(p *float64) float64 {
	if p == nil {
		return 0
	}
	return *p
}
