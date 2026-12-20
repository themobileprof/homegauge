package admin

import (
	"strings"

	"github.com/google/uuid"
)

// productFields are the product attributes both admins and lenders may submit.
// Country is optional here: lenders default to their own, and bindProductWrite requires it from admins.
type productFields struct {
	CountryCode      string   `json:"country_code"`
	Name             string   `json:"name" binding:"required,min=2"`
	Description      string   `json:"description"`
	MortgageType     string   `json:"mortgage_type" binding:"required"`
	MinLoanAmount    *float64 `json:"min_loan_amount"`
	MaxLoanAmount    *float64 `json:"max_loan_amount"`
	MinIncome        *float64 `json:"min_income"`
	MaxAge           *int     `json:"max_age"`
	MaxTenorYears    *int     `json:"max_tenor_years"`
	MinEquityPct     *float64 `json:"min_equity_pct"`
	InterestRate     *float64 `json:"interest_rate"`
	InterestRateMin  *float64 `json:"interest_rate_min"`
	InterestRateMax  *float64 `json:"interest_rate_max"`
	InterestRateType string   `json:"interest_rate_type"`
	ProcessingFee    *float64 `json:"processing_fee"`
	ValuationFee     *float64 `json:"valuation_fee"`
	LegalFee         *float64 `json:"legal_fee"`
	Status           string   `json:"status"`
	Source           string   `json:"source"`
	SourceURL        string   `json:"source_url"`
	SyncRules        *bool    `json:"sync_rules"`
}

// productWrite is the body admins submit, and the form every product write takes before it is stored.
type productWrite struct {
	productFields
	LenderID           string `json:"lender_id" binding:"required"`
	VerificationStatus string `json:"verification_status"`
}

// shouldSyncRules reports whether eligibility rules follow the submitted numbers. On unless switched off.
func (f productFields) shouldSyncRules() bool {
	return f.SyncRules == nil || *f.SyncRules
}

func validateProductWrite(in productWrite) string {
	if _, err := uuid.Parse(in.LenderID); err != nil {
		return "Choose a lender."
	}
	if strings.TrimSpace(in.CountryCode) == "" {
		return "Choose a country."
	}
	if !validMortgageType(in.MortgageType) {
		return "Mortgage type must be nhf, mreif, commercial, scheme, or other."
	}
	if in.InterestRateType != "" && !validRateType(in.InterestRateType) {
		return "Interest rate type must be fixed, variable, or negotiable."
	}
	if (in.InterestRateMin == nil) != (in.InterestRateMax == nil) {
		return "Set both a minimum and maximum rate, or leave the band empty."
	}
	if in.InterestRateMin != nil && in.InterestRateMax != nil && *in.InterestRateMin > *in.InterestRateMax {
		return "Minimum rate cannot be greater than maximum rate."
	}
	if in.InterestRate != nil && in.InterestRateMin != nil && in.InterestRateMax != nil {
		if *in.InterestRate < *in.InterestRateMin || *in.InterestRate > *in.InterestRateMax {
			return "Indicative rate must sit inside the min–max band."
		}
	}
	if in.MinLoanAmount != nil && in.MaxLoanAmount != nil && *in.MinLoanAmount > *in.MaxLoanAmount {
		return "Minimum loan cannot be greater than maximum loan."
	}
	if in.Status != "" && !validProductStatus(in.Status) {
		return "Status must be active or inactive."
	}
	if in.VerificationStatus != "" && !validVerification(in.VerificationStatus) {
		return "Verification must be verified, needs_verification, or expired."
	}
	return ""
}

func validMortgageType(v string) bool {
	switch v {
	case "nhf", "mreif", "commercial", "scheme", "other":
		return true
	default:
		return false
	}
}

func validRateType(v string) bool {
	return v == "fixed" || v == "variable" || v == "negotiable"
}

func validProductStatus(v string) bool {
	return v == "active" || v == "inactive"
}

func validVerification(v string) bool {
	return v == "verified" || v == "needs_verification" || v == "expired"
}

func defaultRateType(v string) string {
	if validRateType(v) {
		return v
	}
	return "fixed"
}

func defaultProductStatus(v string) string {
	if validProductStatus(v) {
		return v
	}
	return "active"
}

func defaultVerification(v string) string {
	if validVerification(v) {
		return v
	}
	return "needs_verification"
}
