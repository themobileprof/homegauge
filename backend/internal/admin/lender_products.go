package admin

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/homegauge/homegauge/backend/internal/auth"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

func (h *Handler) RegisterLender(rg *gin.RouterGroup) {
	rg.GET("/products", h.LenderListProducts)
	rg.GET("/products/:id", h.LenderGetProduct)
	rg.POST("/products", h.LenderCreateProduct)
	rg.PATCH("/products/:id", h.LenderUpdateProduct)
}

func (h *Handler) LenderListProducts(c *gin.Context) {
	lenderID, ok := requireLenderSession(c)
	if !ok {
		return
	}
	h.respondProducts(c, ` WHERE p.deleted_at IS NULL AND p.lender_id = $1::uuid ORDER BY p.updated_at DESC`, lenderID.String())
}

func (h *Handler) LenderGetProduct(c *gin.Context) {
	lenderID, ok := requireLenderSession(c)
	if !ok {
		return
	}
	p, ok := h.lenderOwnedProduct(c, lenderID)
	if !ok {
		return
	}
	c.JSON(http.StatusOK, gin.H{"product": p})
}

func (h *Handler) LenderCreateProduct(c *gin.Context) {
	lenderID, ok := requireLenderSession(c)
	if !ok {
		return
	}
	in, ok := h.bindLenderProduct(c, lenderID)
	if !ok {
		return
	}
	h.createProduct(c, in)
}

func (h *Handler) LenderUpdateProduct(c *gin.Context) {
	lenderID, ok := requireLenderSession(c)
	if !ok {
		return
	}
	if _, ok := h.lenderOwnedProduct(c, lenderID); !ok {
		return
	}
	in, ok := h.bindLenderProduct(c, lenderID)
	if !ok {
		return
	}
	h.saveProduct(c, c.Param("id"), in, &lenderID)
}

func requireLenderSession(c *gin.Context) (uuid.UUID, bool) {
	user, ok := auth.LookupCurrentUser(c)
	if !ok {
		httpx.Unauthorized(c, "Sign in required.")
		return uuid.Nil, false
	}
	if user.LenderID == nil {
		httpx.Forbidden(c, "Your account is not linked to a lender.")
		return uuid.Nil, false
	}
	return *user.LenderID, true
}

// lenderOwnedProduct loads the product named in the path. Another lender's product responds as not found.
func (h *Handler) lenderOwnedProduct(c *gin.Context, lenderID uuid.UUID) (*adminProduct, bool) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		httpx.BadRequest(c, "Unknown product.")
		return nil, false
	}
	p, err := h.getProduct(c.Request.Context(), id)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		httpx.Internal(c, "Could not load product.")
		return nil, false
	}
	if err != nil || p.LenderID != lenderID.String() {
		httpx.NotFound(c, "Product not found.")
		return nil, false
	}
	return p, true
}

// bindLenderProduct reads and checks a lender's product body, responding with the problem if there is one.
func (h *Handler) bindLenderProduct(c *gin.Context, lenderID uuid.UUID) (productWrite, bool) {
	org, err := h.getLender(c.Request.Context(), lenderID.String())
	if err != nil {
		httpx.Internal(c, "Could not load your lender profile.")
		return productWrite{}, false
	}
	var fields productFields
	if err := c.ShouldBindJSON(&fields); err != nil {
		httpx.BadRequest(c, "Name and mortgage type are required.")
		return productWrite{}, false
	}
	in, msg := lenderProductWrite(fields, lenderID.String(), org.CountryCode)
	if msg != "" {
		httpx.BadRequest(c, msg)
		return productWrite{}, false
	}
	return in, true
}

// lenderProductWrite completes a lender's submission with the parts they do not control:
// the product stays with their organisation and country, and every edit needs re-verification.
func lenderProductWrite(fields productFields, lenderID, orgCountry string) (productWrite, string) {
	fields.CountryCode = strings.ToUpper(strings.TrimSpace(fields.CountryCode))
	if fields.CountryCode == "" {
		fields.CountryCode = strings.ToUpper(orgCountry)
	}
	if !strings.EqualFold(fields.CountryCode, orgCountry) {
		return productWrite{}, "Products must stay in your lender’s country."
	}
	in := productWrite{
		productFields:      fields,
		LenderID:           lenderID,
		VerificationStatus: "needs_verification",
	}
	if msg := validateProductWrite(in); msg != "" {
		return productWrite{}, msg
	}
	return in, ""
}
