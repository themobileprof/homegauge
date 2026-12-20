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

func (h *Handler) ListProducts(c *gin.Context) {
	clause := ` WHERE p.deleted_at IS NULL`
	args := []any{}
	if country := strings.TrimSpace(c.Query("country")); country != "" {
		clause += ` AND p.country_code = $1`
		args = append(args, country)
	}
	h.respondProducts(c, clause+` ORDER BY p.updated_at DESC`, args...)
}

func (h *Handler) CreateProduct(c *gin.Context) {
	in, ok := h.bindProductWrite(c)
	if !ok {
		return
	}
	h.createProduct(c, in)
}

func (h *Handler) UpdateProduct(c *gin.Context) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		httpx.BadRequest(c, "Unknown product.")
		return
	}
	if _, err := h.getProduct(c.Request.Context(), id); errors.Is(err, sql.ErrNoRows) {
		httpx.NotFound(c, "Product not found.")
		return
	} else if err != nil {
		httpx.Internal(c, "Could not update product.")
		return
	}
	in, ok := h.bindProductWrite(c)
	if !ok {
		return
	}
	h.saveProduct(c, id, in, nil)
}

func (h *Handler) DeleteProduct(c *gin.Context) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		httpx.BadRequest(c, "Unknown product.")
		return
	}
	res, err := h.db.ExecContext(c.Request.Context(), `
		UPDATE mortgage_products SET deleted_at=NOW(), status='inactive', updated_at=NOW()
		WHERE id=$1::uuid AND deleted_at IS NULL
	`, id)
	if err != nil {
		httpx.Internal(c, "Could not remove product.")
		return
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		httpx.NotFound(c, "Product not found.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true})
}

// bindProductWrite reads and checks an admin product body, responding with the problem if there is one.
func (h *Handler) bindProductWrite(c *gin.Context) (productWrite, bool) {
	var in productWrite
	if err := c.ShouldBindJSON(&in); err != nil || in.CountryCode == "" {
		httpx.BadRequest(c, "Name, lender, country, and mortgage type are required.")
		return in, false
	}
	if msg := validateProductWrite(in); msg != "" {
		httpx.BadRequest(c, msg)
		return in, false
	}
	if err := h.requireCountry(c.Request.Context(), in.CountryCode); err != nil {
		httpx.BadRequest(c, "Unknown country.")
		return in, false
	}
	if err := h.requireLender(c.Request.Context(), in.LenderID, in.CountryCode); err != nil {
		httpx.BadRequest(c, err.Error())
		return in, false
	}
	return in, true
}

func (h *Handler) respondProducts(c *gin.Context, clause string, args ...any) {
	products, err := h.queryProducts(c.Request.Context(), clause, args...)
	if err != nil {
		httpx.Internal(c, "Could not load products.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"products": products})
}

// createProduct stores a validated product with its rules and default documents, then responds with it.
func (h *Handler) createProduct(c *gin.Context, in productWrite) {
	ctx := c.Request.Context()
	id, err := h.insertProduct(ctx, in)
	if err != nil {
		httpx.Internal(c, "Could not create product.")
		return
	}
	if in.shouldSyncRules() {
		if err := h.syncDerivedRules(ctx, id, in, true); err != nil {
			httpx.Internal(c, "Product saved but eligibility rules could not be updated.")
			return
		}
	}
	if err := h.ensureDefaultDocuments(ctx, id); err != nil {
		httpx.Internal(c, "Product saved but the default document list could not be attached.")
		return
	}
	p, err := h.getProduct(ctx, id)
	if err != nil {
		httpx.Internal(c, "Product created but could not be loaded.")
		return
	}
	c.JSON(http.StatusCreated, gin.H{"product": p})
}

// saveProduct updates a product from validated input, then responds with it. See updateProduct for ownerID.
func (h *Handler) saveProduct(c *gin.Context, id string, in productWrite, ownerID *uuid.UUID) {
	ctx := c.Request.Context()
	if err := h.updateProduct(ctx, id, in, ownerID); err != nil {
		httpx.Internal(c, "Could not update product.")
		return
	}
	if in.shouldSyncRules() {
		if err := h.syncDerivedRules(ctx, id, in, false); err != nil {
			httpx.Internal(c, "Product saved but eligibility rules could not be updated.")
			return
		}
	}
	p, err := h.getProduct(ctx, id)
	if err != nil {
		httpx.Internal(c, "Could not load updated product.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"product": p})
}

func (h *Handler) requireCountry(ctx context.Context, code string) error {
	var exists string
	return h.db.QueryRowContext(ctx, `SELECT code FROM countries WHERE code=$1`, strings.ToUpper(strings.TrimSpace(code))).Scan(&exists)
}
