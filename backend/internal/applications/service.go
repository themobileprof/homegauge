package applications

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
)

var (
	ErrNotFound       = errors.New("not found")
	ErrForbidden      = errors.New("forbidden")
	ErrInvalid        = errors.New("invalid status")
	ErrInvalidAdvisor = errors.New("invalid advisor")
)

type Application struct {
	ID                   uuid.UUID  `json:"id"`
	UserID               uuid.UUID  `json:"user_id"`
	CustomerEmail        string     `json:"customer_email,omitempty"`
	CustomerName         string     `json:"customer_name,omitempty"`
	AssessmentID         *uuid.UUID `json:"assessment_id,omitempty"`
	PreferredProductID   *uuid.UUID `json:"preferred_product_id,omitempty"`
	PreferredProductName string     `json:"preferred_product_name,omitempty"`
	LenderID             *uuid.UUID `json:"lender_id,omitempty"`
	LenderName           string     `json:"lender_name,omitempty"`
	LenderHasAccount     bool       `json:"lender_has_account,omitempty"`
	Status               string     `json:"status"`
	AssignedAdvisorID    *uuid.UUID `json:"assigned_advisor_id,omitempty"`
	AssignedAdvisorName  string     `json:"assigned_advisor_name,omitempty"`
	AssignedAdvisorEmail string     `json:"assigned_advisor_email,omitempty"`
	NextActionText       string     `json:"next_action_text"`
	CreatedAt            time.Time  `json:"created_at"`
	UpdatedAt            time.Time  `json:"updated_at"`
}

type Service struct {
	db      *sql.DB
	funding FundingSyncer
}

// FundingSyncer creates/updates pre-disbursement obligations when a product is
// chosen, and adds HomeOwners service charges at set moments of the journey.
type FundingSyncer interface {
	SyncObligations(ctx context.Context, appID, productID uuid.UUID) error
	ChargeFor(ctx context.Context, appID uuid.UUID, when string) error
}

// Statuses that add service charges, and the moment name each one maps to.
var chargeMoments = map[string]string{
	"SUBMITTED_TO_LENDER": "submitted_to_lender",
	"APPROVED":            "offer",
}

func NewService(db *sql.DB) *Service { return &Service{db: db} }

func (s *Service) SetFundingSync(f FundingSyncer) { s.funding = f }

func (s *Service) GetMine(ctx context.Context, userID uuid.UUID) (*Application, error) {
	var id uuid.UUID
	err := s.db.QueryRowContext(ctx, `
		SELECT id FROM mortgage_applications
		WHERE user_id=$1 AND status NOT IN ('CANCELLED')
		ORDER BY created_at DESC LIMIT 1
	`, userID).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return s.GetByID(ctx, id)
}

func (s *Service) RequestAdvisor(ctx context.Context, userID uuid.UUID) (*Application, error) {
	app, err := s.GetMine(ctx, userID)
	if errors.Is(err, ErrNotFound) {
		var id uuid.UUID
		err = s.db.QueryRowContext(ctx, `
			INSERT INTO mortgage_applications (user_id, status, next_action_text)
			VALUES ($1, 'DOCUMENTS_PENDING', 'An advisor will review your case shortly.')
			RETURNING id
		`, userID).Scan(&id)
		if err != nil {
			return nil, err
		}
		app, err = s.GetByID(ctx, id)
	}
	if err != nil {
		return nil, err
	}
	_, _ = s.db.ExecContext(ctx, `
		UPDATE mortgage_applications
		SET next_action_text = 'Advisor assistance requested. We will review your documents and eligibility.',
		    updated_at = NOW()
		WHERE id = $1
	`, app.ID)
	_, _ = s.db.ExecContext(ctx, `
		INSERT INTO application_events (application_id, actor_id, event_type, payload)
		VALUES ($1, $2, 'advisor_requested', '{"source":"customer"}')
	`, app.ID, userID)

	_ = s.createProgrammaticSuggestions(ctx, app)
	if s.funding != nil {
		_ = s.funding.ChargeFor(ctx, app.ID, "advisor_requested")
	}
	return s.GetByID(ctx, app.ID)
}

func (s *Service) SetPreferredProduct(ctx context.Context, actorID, appID, productID uuid.UUID) (*Application, error) {
	var name, status string
	err := s.db.QueryRowContext(ctx, `
		SELECT name, status FROM mortgage_products WHERE id=$1 AND deleted_at IS NULL
	`, productID).Scan(&name, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if status != "active" {
		return nil, ErrInvalid
	}
	_, err = s.db.ExecContext(ctx, `
		UPDATE mortgage_applications SET preferred_product_id=$2, updated_at=NOW() WHERE id=$1
	`, appID, productID)
	if err != nil {
		return nil, err
	}
	_, _ = s.db.ExecContext(ctx, `
		INSERT INTO application_events (application_id, actor_id, event_type, payload)
		VALUES ($1,$2,'preferred_product_set', jsonb_build_object('product_id', $3::text, 'product_name', $4::text))
	`, appID, actorID, productID, name)
	if s.funding != nil {
		_ = s.funding.SyncObligations(ctx, appID, productID)
	}
	return s.GetByID(ctx, appID)
}

type LenderOrg struct {
	ID          uuid.UUID `json:"id"`
	CountryCode string    `json:"country_code"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
}

func (s *Service) LenderOrg(ctx context.Context, lenderID uuid.UUID) (*LenderOrg, error) {
	var o LenderOrg
	err := s.db.QueryRowContext(ctx, `
		SELECT id, country_code, name, description FROM lenders
		WHERE id=$1 AND deleted_at IS NULL
	`, lenderID).Scan(&o.ID, &o.CountryCode, &o.Name, &o.Description)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &o, nil
}

func (s *Service) UpdateStatus(ctx context.Context, actorID, appID uuid.UUID, status, nextAction string, allowed map[string]bool) (*Application, error) {
	if allowed == nil {
		allowed = allCaseStatuses
	}
	if !allowed[status] {
		return nil, ErrInvalid
	}
	var from string
	_ = s.db.QueryRowContext(ctx, `SELECT status FROM mortgage_applications WHERE id=$1`, appID).Scan(&from)
	_, err := s.db.ExecContext(ctx, `
		UPDATE mortgage_applications SET status=$2, next_action_text=COALESCE(NULLIF($3,''), next_action_text), updated_at=NOW()
		WHERE id=$1
	`, appID, status, nextAction)
	if err != nil {
		return nil, err
	}
	_, _ = s.db.ExecContext(ctx, `
		INSERT INTO application_events (application_id, actor_id, event_type, from_status, to_status, payload)
		VALUES ($1,$2,'status_changed',$3,$4,'{}')
	`, appID, actorID, from, status)
	if when, ok := chargeMoments[status]; ok && from != status && s.funding != nil {
		_ = s.funding.ChargeFor(ctx, appID, when)
	}
	return s.GetByID(ctx, appID)
}

func (s *Service) Assign(ctx context.Context, actorID, appID, advisorID uuid.UUID) (*Application, error) {
	if _, err := s.GetByID(ctx, appID); err != nil {
		return nil, err
	}
	var role, ustatus, email, name string
	err := s.db.QueryRowContext(ctx, `
		SELECT u.role::text, u.status, u.email, COALESCE(p.full_name,'')
		FROM users u
		LEFT JOIN user_profiles p ON p.user_id = u.id
		WHERE u.id=$1 AND u.deleted_at IS NULL
	`, advisorID).Scan(&role, &ustatus, &email, &name)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrInvalidAdvisor
	}
	if err != nil {
		return nil, err
	}
	if role != "ADVISOR" || ustatus != "active" {
		return nil, ErrInvalidAdvisor
	}
	label := name
	if label == "" {
		label = email
	}
	next := fmt.Sprintf("Assigned to %s.", label)
	_, err = s.db.ExecContext(ctx, `
		UPDATE mortgage_applications SET assigned_advisor_id=$2, next_action_text=$3, updated_at=NOW() WHERE id=$1
	`, appID, advisorID, next)
	if err != nil {
		return nil, err
	}
	_, _ = s.db.ExecContext(ctx, `UPDATE advisor_assignments SET active=FALSE WHERE application_id=$1 AND active=TRUE`, appID)
	_, err = s.db.ExecContext(ctx, `
		INSERT INTO advisor_assignments (application_id, advisor_id, assigned_by, active)
		VALUES ($1,$2,$3,TRUE)
	`, appID, advisorID, actorID)
	if err != nil {
		return nil, err
	}
	_, _ = s.db.ExecContext(ctx, `
		INSERT INTO application_events (application_id, actor_id, event_type, payload)
		VALUES ($1,$2,'assigned', jsonb_build_object('advisor_id', $3::text))
	`, appID, actorID, advisorID)
	return s.GetByID(ctx, appID)
}
