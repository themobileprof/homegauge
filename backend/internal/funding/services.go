package funding

import (
	"context"
	"database/sql"
	"errors"
	"math"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
)

// Service charges: HomeOwners' own fees for help along the journey.
//
// A price lives in service_prices. When a service is used on a file, a charge
// row is added to funding_obligations (kind='service') with the price fixed at
// that moment and status 'proposed'. Nothing is owed until the buyer agrees
// (status 'pending'); payments are then matched to it like any other fee.

// Moments in the journey that add a charge automatically.
const (
	ChargeManual            = "manual"
	ChargeAdvisorRequested  = "advisor_requested"
	ChargeSubmittedToLender = "submitted_to_lender"
	ChargeOffer             = "offer"
)

var (
	validStages   = map[string]bool{"check": true, "papers": true, "bank": true, "home": true}
	validPricing  = map[string]bool{"flat": true, "percent": true}
	validTriggers = map[string]bool{ChargeManual: true, ChargeAdvisorRequested: true, ChargeSubmittedToLender: true, ChargeOffer: true}
	keyPattern    = regexp.MustCompile(`^[a-z][a-z0-9_]{1,39}$`)
)

type ServicePrice struct {
	Key         string    `json:"key"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	Stage       string    `json:"stage"`
	Pricing     string    `json:"pricing"`
	Amount      float64   `json:"amount"`
	Percent     float64   `json:"percent"`
	MinAmount   *float64  `json:"min_amount"`
	MaxAmount   *float64  `json:"max_amount"`
	ChargeWhen  string    `json:"charge_when"`
	Active      bool      `json:"active"`
	SortOrder   int       `json:"sort_order"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// Validate normalises and checks a price before it is saved.
func (p *ServicePrice) Validate() error {
	p.Name = strings.TrimSpace(p.Name)
	p.Description = strings.TrimSpace(p.Description)
	if p.Name == "" || len(p.Name) > 80 || len(p.Description) > 400 {
		return ErrInvalid
	}
	if !validStages[p.Stage] || !validPricing[p.Pricing] || !validTriggers[p.ChargeWhen] {
		return ErrInvalid
	}
	if p.Amount < 0 || p.Percent < 0 || p.Percent > 10 {
		return ErrInvalid
	}
	if p.Pricing == "flat" && p.Active && p.Amount <= 0 {
		return ErrInvalid
	}
	if p.Pricing == "percent" && p.Active && p.Percent <= 0 {
		return ErrInvalid
	}
	if p.MinAmount != nil && *p.MinAmount <= 0 {
		p.MinAmount = nil
	}
	if p.MaxAmount != nil && *p.MaxAmount <= 0 {
		p.MaxAmount = nil
	}
	if p.MinAmount != nil && p.MaxAmount != nil && *p.MinAmount > *p.MaxAmount {
		return ErrInvalid
	}
	return nil
}

// PriceFor works out the charge for one file. loan is the loan size if known
// (0 when not). It returns nil when the price can't be set yet.
func (p ServicePrice) PriceFor(loan float64) *float64 {
	var v float64
	switch p.Pricing {
	case "flat":
		v = p.Amount
	case "percent":
		if loan <= 0 {
			if p.MaxAmount != nil {
				v = *p.MaxAmount
			} else {
				return nil
			}
		} else {
			v = loan * p.Percent / 100
		}
		if p.MinAmount != nil && v < *p.MinAmount {
			v = *p.MinAmount
		}
		if p.MaxAmount != nil && v > *p.MaxAmount {
			v = *p.MaxAmount
		}
	}
	v = math.Round(v)
	if v <= 0 {
		return nil
	}
	return &v
}

const priceColumns = `key, name, description, stage, pricing, amount, percent, min_amount, max_amount,
	charge_when, active, sort_order, updated_at`

type rowScanner interface{ Scan(dest ...any) error }

func scanPrice(r rowScanner) (ServicePrice, error) {
	var p ServicePrice
	var minA, maxA sql.NullFloat64
	err := r.Scan(&p.Key, &p.Name, &p.Description, &p.Stage, &p.Pricing, &p.Amount, &p.Percent,
		&minA, &maxA, &p.ChargeWhen, &p.Active, &p.SortOrder, &p.UpdatedAt)
	if minA.Valid {
		v := minA.Float64
		p.MinAmount = &v
	}
	if maxA.Valid {
		v := maxA.Float64
		p.MaxAmount = &v
	}
	return p, err
}

// ListPrices returns the price list; activeOnly for what buyers see.
func (s *Service) ListPrices(ctx context.Context, activeOnly bool) ([]ServicePrice, error) {
	q := `SELECT ` + priceColumns + ` FROM service_prices`
	if activeOnly {
		q += ` WHERE active`
	}
	q += ` ORDER BY sort_order, name`
	rows, err := s.db.QueryContext(ctx, q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []ServicePrice{}
	for rows.Next() {
		p, err := scanPrice(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func (s *Service) getPrice(ctx context.Context, key string) (*ServicePrice, error) {
	p, err := scanPrice(s.db.QueryRowContext(ctx, `SELECT `+priceColumns+` FROM service_prices WHERE key=$1`, key))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &p, nil
}

// SavePrice creates (create=true) or updates a price. Charges already on files
// keep the price they were added at.
func (s *Service) SavePrice(ctx context.Context, actorID uuid.UUID, p ServicePrice, create bool) (*ServicePrice, error) {
	p.Key = strings.TrimSpace(strings.ToLower(p.Key))
	if !keyPattern.MatchString(p.Key) {
		return nil, ErrInvalid
	}
	if err := p.Validate(); err != nil {
		return nil, err
	}
	var res sql.Result
	var err error
	if create {
		res, err = s.db.ExecContext(ctx, `
			INSERT INTO service_prices (key, name, description, stage, pricing, amount, percent,
				min_amount, max_amount, charge_when, active, sort_order, updated_by)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
			ON CONFLICT (key) DO NOTHING
		`, p.Key, p.Name, p.Description, p.Stage, p.Pricing, p.Amount, p.Percent,
			p.MinAmount, p.MaxAmount, p.ChargeWhen, p.Active, p.SortOrder, actorID)
	} else {
		res, err = s.db.ExecContext(ctx, `
			UPDATE service_prices SET name=$2, description=$3, stage=$4, pricing=$5, amount=$6, percent=$7,
				min_amount=$8, max_amount=$9, charge_when=$10, active=$11, sort_order=$12,
				updated_by=$13, updated_at=NOW()
			WHERE key=$1
		`, p.Key, p.Name, p.Description, p.Stage, p.Pricing, p.Amount, p.Percent,
			p.MinAmount, p.MaxAmount, p.ChargeWhen, p.Active, p.SortOrder, actorID)
	}
	if err != nil {
		return nil, err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		if create {
			return nil, ErrConflict
		}
		return nil, ErrNotFound
	}
	return s.getPrice(ctx, p.Key)
}

// loanBasis estimates the loan size for percentage prices: the amount the
// buyer asked for, else their target home price less the product's deposit.
func (s *Service) loanBasis(ctx context.Context, appID uuid.UUID) float64 {
	var loan, price, equity sql.NullFloat64
	_ = s.db.QueryRowContext(ctx, `
		SELECT e.desired_loan_amount, e.desired_property_price, p.min_equity_pct
		FROM mortgage_applications a
		LEFT JOIN eligibility_assessments e ON e.id = a.assessment_id
		LEFT JOIN mortgage_products p ON p.id = a.preferred_product_id
		WHERE a.id=$1
	`, appID).Scan(&loan, &price, &equity)
	if loan.Valid && loan.Float64 > 0 {
		return loan.Float64
	}
	if price.Valid && price.Float64 > 0 {
		eq := 0.0
		if equity.Valid {
			eq = equity.Float64
		}
		return price.Float64 * (1 - eq/100)
	}
	return 0
}

// addCharge puts one service on a file as 'proposed'. If the service was
// already added it is left alone, unless reopen is set and the buyer had said
// no: then it is offered again at today's price.
func (s *Service) addCharge(ctx context.Context, appID uuid.UUID, p ServicePrice, amount *float64, reopen bool) error {
	if amount == nil {
		amount = p.PriceFor(s.loanBasis(ctx, appID))
	}
	conflict := `DO NOTHING`
	if reopen {
		conflict = `DO UPDATE SET status='proposed', amount=EXCLUDED.amount, label=EXCLUDED.label,
			note=EXCLUDED.note, agreed_at=NULL, agreed_by=NULL, updated_at=NOW()
			WHERE funding_obligations.status = 'declined'`
	}
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO funding_obligations (
			application_id, obligation_key, label, amount, currency_code, due_phase, collectable,
			note, sort_order, status, kind, service_key
		) VALUES ($1,$2,$3,$4,'NGN',$5,TRUE,$6,$7,'proposed','service',$8)
		ON CONFLICT (application_id, obligation_key) `+conflict,
		appID, "svc:"+p.Key, p.Name, amount, "stage_"+p.Stage, p.Description, 100+p.SortOrder, p.Key)
	return err
}

// ChargeFor adds every switched-on service tied to this moment of the journey.
// Safe to call more than once.
func (s *Service) ChargeFor(ctx context.Context, appID uuid.UUID, when string) error {
	if when == ChargeManual || !validTriggers[when] {
		return nil
	}
	prices, err := s.ListPrices(ctx, true)
	if err != nil {
		return err
	}
	for _, p := range prices {
		if p.ChargeWhen != when {
			continue
		}
		if err := s.addCharge(ctx, appID, p, nil, false); err != nil {
			return err
		}
	}
	return nil
}

// AddServiceToCase lets an advisor add a switched-on service to a file, with
// an optional price for this file (e.g. once the loan size is known).
func (s *Service) AddServiceToCase(ctx context.Context, appID uuid.UUID, key string, amount *float64) error {
	p, err := s.getPrice(ctx, key)
	if err != nil {
		return err
	}
	if !p.Active {
		return ErrInvalid
	}
	if amount != nil && *amount <= 0 {
		return ErrInvalid
	}
	return s.addCharge(ctx, appID, *p, amount, true)
}

// AnswerCharge records the buyer's yes or no to a proposed charge.
func (s *Service) AnswerCharge(ctx context.Context, userID, obligationID uuid.UUID, agree bool) error {
	appID, _, _, err := s.userApp(ctx, userID)
	if err != nil {
		return err
	}
	var kind, status string
	var amount sql.NullFloat64
	err = s.db.QueryRowContext(ctx, `
		SELECT kind, status, amount FROM funding_obligations WHERE id=$1 AND application_id=$2
	`, obligationID, appID).Scan(&kind, &status, &amount)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}
	if kind != "service" || status != "proposed" {
		return ErrInvalid
	}
	if !agree {
		_, err = s.db.ExecContext(ctx, `
			UPDATE funding_obligations SET status='declined', updated_at=NOW() WHERE id=$1
		`, obligationID)
		return err
	}
	if !amount.Valid || amount.Float64 <= 0 {
		return ErrNoPrice
	}
	_, err = s.db.ExecContext(ctx, `
		UPDATE funding_obligations SET status='pending', agreed_at=NOW(), agreed_by=$2, updated_at=NOW()
		WHERE id=$1 AND status='proposed'
	`, obligationID, userID)
	if err != nil {
		return err
	}
	_, _ = s.db.ExecContext(ctx, `
		INSERT INTO application_events (application_id, actor_id, event_type, payload)
		VALUES ($1,$2,'service_charge_agreed', jsonb_build_object('obligation_id', $3::text, 'amount', $4::numeric))
	`, appID, userID, obligationID.String(), amount.Float64)
	// Money that came in before the buyer agreed is applied now.
	if spare := s.unallocated(ctx, appID); spare > 0 {
		return s.allocateCredit(ctx, appID, spare)
	}
	return nil
}

// unallocated is money received on the file that isn't matched to a charge yet.
func (s *Service) unallocated(ctx context.Context, appID uuid.UUID) float64 {
	var in, used float64
	_ = s.db.QueryRowContext(ctx, `
		SELECT COALESCE((SELECT SUM(amount) FROM funding_movements
			WHERE application_id=$1 AND direction='credit' AND status='success'),0),
		       COALESCE((SELECT SUM(amount_received) FROM funding_obligations WHERE application_id=$1),0)
	`, appID).Scan(&in, &used)
	return max0(in - used)
}
