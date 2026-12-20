package admin

import (
	"context"
	"database/sql"
	"strings"
	"time"

	"github.com/google/uuid"
)

type adminProduct struct {
	ID                 string     `json:"id"`
	CountryCode        string     `json:"country_code"`
	CurrencyCode       string     `json:"currency_code"`
	LenderID           string     `json:"lender_id"`
	LenderName         string     `json:"lender_name"`
	Name               string     `json:"name"`
	Description        string     `json:"description"`
	MortgageType       string     `json:"mortgage_type"`
	MinLoanAmount      *float64   `json:"min_loan_amount"`
	MaxLoanAmount      *float64   `json:"max_loan_amount"`
	MinIncome          *float64   `json:"min_income"`
	MaxAge             *int       `json:"max_age"`
	MaxTenorYears      *int       `json:"max_tenor_years"`
	MinEquityPct       *float64   `json:"min_equity_pct"`
	InterestRate       *float64   `json:"interest_rate"`
	InterestRateMin    *float64   `json:"interest_rate_min"`
	InterestRateMax    *float64   `json:"interest_rate_max"`
	InterestRateType   string     `json:"interest_rate_type"`
	ProcessingFee      *float64   `json:"processing_fee"`
	ValuationFee       *float64   `json:"valuation_fee"`
	LegalFee           *float64   `json:"legal_fee"`
	Status             string     `json:"status"`
	Source             *string    `json:"source,omitempty"`
	SourceURL          *string    `json:"source_url,omitempty"`
	VerificationStatus string     `json:"verification_status"`
	LastVerifiedAt     *time.Time `json:"last_verified_at,omitempty"`
	UpdatedAt          time.Time  `json:"updated_at"`
}

const productSelect = `
	SELECT p.id::text, p.country_code, c.currency_code, p.lender_id::text, l.name, p.name, p.description, p.mortgage_type,
		p.min_loan_amount, p.max_loan_amount, p.min_income, p.max_age, p.max_tenor_years,
		p.min_equity_pct, p.interest_rate, p.interest_rate_min, p.interest_rate_max, p.interest_rate_type,
		p.processing_fee, p.valuation_fee, p.legal_fee, p.status,
		p.source, p.source_url, p.verification_status, p.last_verified_at, p.updated_at
	FROM mortgage_products p
	JOIN lenders l ON l.id = p.lender_id
	JOIN countries c ON c.code = p.country_code
`

// queryProducts runs productSelect followed by the given WHERE/ORDER BY clause.
func (h *Handler) queryProducts(ctx context.Context, clause string, args ...any) ([]adminProduct, error) {
	rows, err := h.db.QueryContext(ctx, productSelect+clause, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []adminProduct{}
	for rows.Next() {
		p, err := scanAdminProduct(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, nil
}

func (h *Handler) getProduct(ctx context.Context, id string) (*adminProduct, error) {
	row := h.db.QueryRowContext(ctx, productSelect+` WHERE p.id=$1::uuid AND p.deleted_at IS NULL`, id)
	p, err := scanAdminProduct(row)
	if err != nil {
		return nil, err
	}
	return &p, nil
}

// productArgs lists the stored columns in the order insertProduct and updateProduct bind them.
func productArgs(in productWrite) []any {
	return []any{
		in.LenderID, strings.ToUpper(in.CountryCode), strings.TrimSpace(in.Name), strings.TrimSpace(in.Description), in.MortgageType,
		in.MinLoanAmount, in.MaxLoanAmount, in.MinIncome, in.MaxAge, in.MaxTenorYears, in.MinEquityPct,
		in.InterestRate, in.InterestRateMin, in.InterestRateMax, defaultRateType(in.InterestRateType), in.ProcessingFee, in.ValuationFee, in.LegalFee,
		defaultProductStatus(in.Status), strings.TrimSpace(in.Source), strings.TrimSpace(in.SourceURL), defaultVerification(in.VerificationStatus),
	}
}

func (h *Handler) insertProduct(ctx context.Context, in productWrite) (string, error) {
	var id string
	err := h.db.QueryRowContext(ctx, `
		INSERT INTO mortgage_products (
			lender_id, country_code, name, description, mortgage_type,
			min_loan_amount, max_loan_amount, min_income, max_age, max_tenor_years, min_equity_pct,
			interest_rate, interest_rate_min, interest_rate_max, interest_rate_type, processing_fee, valuation_fee, legal_fee,
			status, source, source_url, verification_status, last_verified_at
		) VALUES (
			$1::uuid, $2, $3, $4, $5,
			$6, $7, $8, $9, $10, $11,
			$12, $13, $14, $15, $16, $17, $18,
			$19, NULLIF($20,''), NULLIF($21,''), $22::verification_status,
			CASE WHEN $22::text = 'verified' THEN NOW() ELSE NULL END
		) RETURNING id::text
	`, productArgs(in)...).Scan(&id)
	return id, err
}

// updateProduct overwrites a product. When ownerID is set, the row must still belong to that lender.
func (h *Handler) updateProduct(ctx context.Context, id string, in productWrite, ownerID *uuid.UUID) error {
	var owner any
	if ownerID != nil {
		owner = ownerID.String()
	}
	args := append([]any{id}, productArgs(in)...)
	_, err := h.db.ExecContext(ctx, `
		UPDATE mortgage_products SET
			lender_id=$2::uuid, country_code=$3, name=$4, description=$5, mortgage_type=$6,
			min_loan_amount=$7, max_loan_amount=$8, min_income=$9, max_age=$10, max_tenor_years=$11, min_equity_pct=$12,
			interest_rate=$13, interest_rate_min=$14, interest_rate_max=$15, interest_rate_type=$16, processing_fee=$17, valuation_fee=$18, legal_fee=$19,
			status=$20, source=NULLIF($21,''), source_url=NULLIF($22,''),
			verification_status=$23::verification_status,
			last_verified_at = CASE
				WHEN $23::text = 'verified' THEN NOW()
				ELSE last_verified_at
			END,
			updated_at=NOW()
		WHERE id=$1::uuid AND deleted_at IS NULL
			AND ($24::uuid IS NULL OR lender_id=$24::uuid)
	`, append(args, owner)...)
	return err
}

func scanAdminProduct(row scannable) (adminProduct, error) {
	var p adminProduct
	var (
		minLoan, maxLoan, minIncome, minEquity, rate sql.NullFloat64
		rateMin, rateMax                             sql.NullFloat64
		proc, val, legal                             sql.NullFloat64
		maxAge, maxTenor                             sql.NullInt64
		source, sourceURL                            sql.NullString
		verified                                     sql.NullTime
	)
	err := row.Scan(
		&p.ID, &p.CountryCode, &p.CurrencyCode, &p.LenderID, &p.LenderName, &p.Name, &p.Description, &p.MortgageType,
		&minLoan, &maxLoan, &minIncome, &maxAge, &maxTenor,
		&minEquity, &rate, &rateMin, &rateMax, &p.InterestRateType,
		&proc, &val, &legal, &p.Status,
		&source, &sourceURL, &p.VerificationStatus, &verified, &p.UpdatedAt,
	)
	if err != nil {
		return p, err
	}
	p.MinLoanAmount = nullF(minLoan)
	p.MaxLoanAmount = nullF(maxLoan)
	p.MinIncome = nullF(minIncome)
	p.MinEquityPct = nullF(minEquity)
	p.InterestRate = nullF(rate)
	p.InterestRateMin = nullF(rateMin)
	p.InterestRateMax = nullF(rateMax)
	p.ProcessingFee = nullF(proc)
	p.ValuationFee = nullF(val)
	p.LegalFee = nullF(legal)
	if maxAge.Valid {
		v := int(maxAge.Int64)
		p.MaxAge = &v
	}
	if maxTenor.Valid {
		v := int(maxTenor.Int64)
		p.MaxTenorYears = &v
	}
	p.Source = nullS(source)
	p.SourceURL = nullS(sourceURL)
	if verified.Valid {
		t := verified.Time
		p.LastVerifiedAt = &t
	}
	return p, nil
}

type scannable interface {
	Scan(dest ...any) error
}

func nullF(n sql.NullFloat64) *float64 {
	if !n.Valid {
		return nil
	}
	v := n.Float64
	return &v
}

func nullS(n sql.NullString) *string {
	if !n.Valid {
		return nil
	}
	v := n.String
	return &v
}
