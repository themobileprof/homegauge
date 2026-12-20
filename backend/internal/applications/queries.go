package applications

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"slices"

	"github.com/google/uuid"
)

// applicationSelect reads the columns scanApplication expects. Callers add the WHERE clause.
const applicationSelect = `
	SELECT a.id, a.user_id, a.assessment_id::text, a.preferred_product_id::text, a.status,
		a.assigned_advisor_id::text, a.next_action_text, a.created_at, a.updated_at,
		u.email, COALESCE(p.full_name,''),
		COALESCE(advp.full_name,''), COALESCE(advu.email,''),
		COALESCE(mp.name,''), COALESCE(ln.name,''), ln.id::text,
		EXISTS(
			SELECT 1 FROM users lu
			WHERE lu.lender_id = ln.id AND lu.role = 'LENDER_USER'
			  AND lu.status = 'active' AND lu.deleted_at IS NULL
		)
	FROM mortgage_applications a
	JOIN users u ON u.id = a.user_id
	LEFT JOIN user_profiles p ON p.user_id = a.user_id
	LEFT JOIN users advu ON advu.id = a.assigned_advisor_id
	LEFT JOIN user_profiles advp ON advp.user_id = a.assigned_advisor_id
	LEFT JOIN mortgage_products mp ON mp.id = a.preferred_product_id AND mp.deleted_at IS NULL
	LEFT JOIN lenders ln ON ln.id = mp.lender_id AND ln.deleted_at IS NULL`

type CaseQuery struct {
	AssignedTo    *uuid.UUID
	Unassigned    bool
	Status        string
	Statuses      []string
	IncludeClosed bool
	LenderID      *uuid.UUID
	Limit         int
}

func (s *Service) ListAdvisorCases(ctx context.Context, advisorID uuid.UUID) ([]Application, error) {
	return s.ListCases(ctx, CaseQuery{AssignedTo: &advisorID, Limit: 100})
}

func (s *Service) ListCases(ctx context.Context, q CaseQuery) ([]Application, error) {
	limit := q.Limit
	if limit <= 0 || limit > 200 {
		limit = 200
	}
	sqlStr := applicationSelect + ` WHERE 1=1`
	args := []any{}
	n := 1
	if q.AssignedTo != nil {
		sqlStr += fmt.Sprintf(` AND a.assigned_advisor_id = $%d`, n)
		args = append(args, *q.AssignedTo)
		n++
	}
	if q.LenderID != nil {
		sqlStr += fmt.Sprintf(` AND mp.lender_id = $%d`, n)
		args = append(args, *q.LenderID)
		n++
	}
	if q.Unassigned {
		sqlStr += ` AND a.assigned_advisor_id IS NULL`
	}
	if q.Status != "" {
		sqlStr += fmt.Sprintf(` AND a.status = $%d`, n)
		args = append(args, q.Status)
		n++
	}
	if len(q.Statuses) > 0 {
		sqlStr += ` AND a.status IN (`
		for i, st := range q.Statuses {
			if i > 0 {
				sqlStr += `,`
			}
			sqlStr += fmt.Sprintf(`$%d`, n)
			args = append(args, st)
			n++
		}
		sqlStr += `)`
	}
	if !q.IncludeClosed && q.Status == "" && len(q.Statuses) == 0 {
		sqlStr += ` AND a.status NOT IN ('CANCELLED')`
	}
	sqlStr += fmt.Sprintf(` ORDER BY a.updated_at DESC LIMIT $%d`, n)
	args = append(args, limit)

	rows, err := s.db.QueryContext(ctx, sqlStr, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Application{}
	for rows.Next() {
		a, err := scanApplication(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

func (s *Service) GetByID(ctx context.Context, id uuid.UUID) (*Application, error) {
	row := s.db.QueryRowContext(ctx, applicationSelect+` WHERE a.id=$1`, id)
	a, err := scanApplication(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &a, nil
}

func (s *Service) GetAdvisorCase(ctx context.Context, advisorID, appID uuid.UUID) (*Application, error) {
	app, err := s.GetByID(ctx, appID)
	if err != nil {
		return nil, err
	}
	if app.AssignedAdvisorID == nil || *app.AssignedAdvisorID != advisorID {
		return nil, ErrForbidden
	}
	return app, nil
}

func (s *Service) GetLenderCase(ctx context.Context, lenderID, appID uuid.UUID) (*Application, error) {
	app, err := s.GetByID(ctx, appID)
	if err != nil {
		return nil, err
	}
	if app.LenderID == nil || *app.LenderID != lenderID {
		return nil, ErrForbidden
	}
	if !slices.Contains(lenderVisibleStatuses, app.Status) {
		return nil, ErrForbidden
	}
	return app, nil
}

func (s *Service) ListLenderCases(ctx context.Context, lenderID uuid.UUID) ([]Application, error) {
	return s.ListCases(ctx, CaseQuery{
		LenderID:      &lenderID,
		Statuses:      lenderVisibleStatuses,
		IncludeClosed: true,
		Limit:         100,
	})
}

func scanApplication(row interface{ Scan(dest ...any) error }) (Application, error) {
	var a Application
	var assessment, preferred, advisor, lenderID sql.NullString
	var email, name, advName, advEmail, productName, lenderName string
	err := row.Scan(
		&a.ID, &a.UserID, &assessment, &preferred, &a.Status, &advisor, &a.NextActionText, &a.CreatedAt, &a.UpdatedAt,
		&email, &name, &advName, &advEmail, &productName, &lenderName, &lenderID, &a.LenderHasAccount,
	)
	if err != nil {
		return a, err
	}
	a.CustomerEmail = email
	a.CustomerName = name
	a.AssignedAdvisorName = advName
	a.AssignedAdvisorEmail = advEmail
	a.PreferredProductName = productName
	a.LenderName = lenderName
	a.AssessmentID = parseNullUUID(assessment)
	a.PreferredProductID = parseNullUUID(preferred)
	a.AssignedAdvisorID = parseNullUUID(advisor)
	a.LenderID = parseNullUUID(lenderID)
	return a, nil
}

func parseNullUUID(ns sql.NullString) *uuid.UUID {
	if !ns.Valid || ns.String == "" {
		return nil
	}
	id, err := uuid.Parse(ns.String)
	if err != nil {
		return nil
	}
	return &id
}
