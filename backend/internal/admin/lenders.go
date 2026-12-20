package admin

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

type adminLender struct {
	ID          string  `json:"id"`
	CountryCode string  `json:"country_code"`
	Name        string  `json:"name"`
	Description string  `json:"description"`
	Website     *string `json:"website,omitempty"`
	Status      string  `json:"status"`
}

type lenderWrite struct {
	Name        string `json:"name" binding:"required,min=2"`
	CountryCode string `json:"country_code" binding:"required"`
	Description string `json:"description"`
	Website     string `json:"website"`
}

func (h *Handler) ListLenders(c *gin.Context) {
	q := `
		SELECT id::text, country_code, name, description, website, status
		FROM lenders WHERE deleted_at IS NULL`
	args := []any{}
	if country := strings.TrimSpace(c.Query("country")); country != "" {
		q += ` AND country_code = $1`
		args = append(args, country)
	}
	q += ` ORDER BY name`
	rows, err := h.db.QueryContext(c.Request.Context(), q, args...)
	if err != nil {
		httpx.Internal(c, "Could not load lenders.")
		return
	}
	defer rows.Close()
	out := []adminLender{}
	for rows.Next() {
		var it adminLender
		var website sql.NullString
		if err := rows.Scan(&it.ID, &it.CountryCode, &it.Name, &it.Description, &website, &it.Status); err != nil {
			httpx.Internal(c, "Could not load lenders.")
			return
		}
		if website.Valid {
			it.Website = &website.String
		}
		out = append(out, it)
	}
	c.JSON(http.StatusOK, gin.H{"lenders": out})
}

func (h *Handler) CreateLender(c *gin.Context) {
	var in lenderWrite
	if err := c.ShouldBindJSON(&in); err != nil {
		httpx.BadRequest(c, "Lender name and country are required.")
		return
	}
	if err := h.requireCountry(c.Request.Context(), in.CountryCode); err != nil {
		httpx.BadRequest(c, "Unknown country.")
		return
	}
	var id string
	err := h.db.QueryRowContext(c.Request.Context(), `
		INSERT INTO lenders (name, description, website, country_code, status, verification_status)
		VALUES ($1, $2, NULLIF($3,''), $4, 'active', 'needs_verification')
		RETURNING id::text
	`, strings.TrimSpace(in.Name), strings.TrimSpace(in.Description), strings.TrimSpace(in.Website), strings.ToUpper(strings.TrimSpace(in.CountryCode))).Scan(&id)
	if err != nil {
		httpx.Internal(c, "Could not create lender.")
		return
	}
	item, err := h.getLender(c.Request.Context(), id)
	if err != nil {
		httpx.Internal(c, "Lender created but could not be loaded.")
		return
	}
	c.JSON(http.StatusCreated, gin.H{"lender": item})
}

func (h *Handler) getLender(ctx context.Context, id string) (*adminLender, error) {
	var it adminLender
	var website sql.NullString
	err := h.db.QueryRowContext(ctx, `
		SELECT id::text, country_code, name, description, website, status
		FROM lenders WHERE id=$1::uuid AND deleted_at IS NULL
	`, id).Scan(&it.ID, &it.CountryCode, &it.Name, &it.Description, &website, &it.Status)
	if err != nil {
		return nil, err
	}
	if website.Valid {
		it.Website = &website.String
	}
	return &it, nil
}

func (h *Handler) requireLender(ctx context.Context, id, country string) error {
	if _, err := uuid.Parse(id); err != nil {
		return errors.New("Choose a lender.")
	}
	var lenderCountry string
	err := h.db.QueryRowContext(ctx, `
		SELECT country_code FROM lenders WHERE id=$1::uuid AND deleted_at IS NULL
	`, id).Scan(&lenderCountry)
	if errors.Is(err, sql.ErrNoRows) {
		return errors.New("Choose a lender.")
	}
	if err != nil {
		return errors.New("Could not check lender.")
	}
	if !strings.EqualFold(lenderCountry, country) {
		return errors.New("That lender belongs to a different country.")
	}
	return nil
}
