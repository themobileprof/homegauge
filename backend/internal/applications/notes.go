package applications

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"time"

	"github.com/google/uuid"
)

type Note struct {
	ID          uuid.UUID `json:"id"`
	AuthorID    uuid.UUID `json:"author_id"`
	AuthorEmail string    `json:"author_email,omitempty"`
	Body        string    `json:"body"`
	Visibility  string    `json:"visibility"`
	CreatedAt   time.Time `json:"created_at"`
}

type Suggestion struct {
	ID             uuid.UUID       `json:"id"`
	SuggestionType string          `json:"suggestion_type"`
	Payload        json.RawMessage `json:"payload"`
	Confidence     *float64        `json:"confidence,omitempty"`
	Status         string          `json:"status"`
	CreatedAt      time.Time       `json:"created_at"`
}

func (s *Service) AddNote(ctx context.Context, authorID, appID uuid.UUID, body, visibility string) (*Note, error) {
	if visibility == "" {
		visibility = "internal"
	}
	switch visibility {
	case "internal", "customer", "lender":
	default:
		visibility = "internal"
	}
	var id uuid.UUID
	var created time.Time
	err := s.db.QueryRowContext(ctx, `
		INSERT INTO advisor_notes (application_id, author_id, body, visibility)
		VALUES ($1,$2,$3,$4) RETURNING id, created_at
	`, appID, authorID, body, visibility).Scan(&id, &created)
	if err != nil {
		return nil, err
	}
	return &Note{ID: id, AuthorID: authorID, Body: body, Visibility: visibility, CreatedAt: created}, nil
}

func (s *Service) ListNotes(ctx context.Context, appID uuid.UUID) ([]Note, error) {
	return s.ListNotesVisible(ctx, appID, nil)
}

func (s *Service) ListNotesVisible(ctx context.Context, appID uuid.UUID, vis []string) ([]Note, error) {
	q := `
		SELECT n.id, n.author_id, u.email, n.body, n.visibility, n.created_at
		FROM advisor_notes n JOIN users u ON u.id = n.author_id
		WHERE n.application_id=$1`
	args := []any{appID}
	if len(vis) > 0 {
		q += ` AND n.visibility IN (`
		for i, v := range vis {
			if i > 0 {
				q += `,`
			}
			q += fmt.Sprintf(`$%d`, i+2)
			args = append(args, v)
		}
		q += `)`
	}
	q += ` ORDER BY n.created_at DESC`
	rows, err := s.db.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Note
	for rows.Next() {
		var n Note
		if err := rows.Scan(&n.ID, &n.AuthorID, &n.AuthorEmail, &n.Body, &n.Visibility, &n.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, n)
	}
	return out, rows.Err()
}

func (s *Service) ListSuggestions(ctx context.Context, appID uuid.UUID) ([]Suggestion, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, suggestion_type, payload, confidence, status, created_at
		FROM concierge_suggestions WHERE application_id=$1 ORDER BY created_at DESC
	`, appID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Suggestion
	for rows.Next() {
		var sg Suggestion
		var conf sql.NullFloat64
		if err := rows.Scan(&sg.ID, &sg.SuggestionType, &sg.Payload, &conf, &sg.Status, &sg.CreatedAt); err != nil {
			return nil, err
		}
		if conf.Valid {
			v := conf.Float64
			sg.Confidence = &v
		}
		out = append(out, sg)
	}
	return out, rows.Err()
}

// ResolveSuggestion closes a work-list item on a case assigned to the reviewer. Others' items are not found.
func (s *Service) ResolveSuggestion(ctx context.Context, reviewerID, suggestionID uuid.UUID, status string) error {
	if status != "approved" && status != "rejected" && status != "applied" {
		return ErrInvalid
	}
	res, err := s.db.ExecContext(ctx, `
		UPDATE concierge_suggestions cs SET status=$2, reviewed_by=$3, reviewed_at=NOW()
		FROM mortgage_applications a
		WHERE cs.id=$1 AND a.id = cs.application_id AND a.assigned_advisor_id=$3
	`, suggestionID, status, reviewerID)
	if err != nil {
		return err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrNotFound
	}
	return nil
}
