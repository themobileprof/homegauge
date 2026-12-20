package applications

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/homegauge/homegauge/backend/internal/auth"
	"github.com/homegauge/homegauge/backend/internal/documents"
	"github.com/homegauge/homegauge/backend/internal/eligibility"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

type Handler struct {
	svc  *Service
	docs *documents.Service
	elig *eligibility.Service
}

func NewHandler(svc *Service, docs *documents.Service, elig *eligibility.Service) *Handler {
	return &Handler{svc: svc, docs: docs, elig: elig}
}

func (h *Handler) updateStatus(c *gin.Context, allowed map[string]bool, invalidMsg string) {
	user := auth.CurrentUser(c)
	id, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return
	}
	var body struct {
		Status     string `json:"status" binding:"required"`
		NextAction string `json:"next_action_text"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		httpx.BadRequest(c, "status is required.")
		return
	}
	if body.Status == "SUBMITTED_TO_LENDER" || body.Status == "LENDER_REVIEW" {
		cur, err := h.svc.GetByID(c.Request.Context(), id)
		if err != nil {
			httpx.Internal(c, "Could not update status.")
			return
		}
		if cur.PreferredProductID == nil {
			httpx.BadRequest(c, "Choose a product (and lender) before sending this file.")
			return
		}
	}
	app, err := h.svc.UpdateStatus(c.Request.Context(), user.ID, id, body.Status, body.NextAction, allowed)
	if errors.Is(err, ErrInvalid) {
		httpx.BadRequest(c, invalidMsg)
		return
	}
	if err != nil {
		httpx.Internal(c, "Could not update status.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"case": app})
}

// checklist returns the buyer's documents for a case. A failed lookup shows as an empty list, not an error.
func (h *Handler) checklist(c *gin.Context, app *Application) []documents.ChecklistItem {
	if h.docs != nil {
		if items, _, err := h.docs.Checklist(c.Request.Context(), app.UserID, app.PreferredProductID); err == nil {
			return items
		}
	}
	return []documents.ChecklistItem{}
}

func parseProductBody(c *gin.Context) (uuid.UUID, bool) {
	var body struct {
		ProductID string `json:"product_id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		httpx.BadRequest(c, "product_id is required.")
		return uuid.Nil, false
	}
	id, err := uuid.Parse(body.ProductID)
	if err != nil {
		httpx.BadRequest(c, "Invalid product id.")
		return uuid.Nil, false
	}
	return id, true
}

func respondCaseError(c *gin.Context, err error, forbiddenMsg string) {
	switch {
	case errors.Is(err, ErrNotFound):
		httpx.NotFound(c, "Case not found.")
	case errors.Is(err, ErrForbidden):
		httpx.Forbidden(c, forbiddenMsg)
	default:
		httpx.Internal(c, "Could not load case.")
	}
}

func respondProductError(c *gin.Context, err error, internalMsg string) {
	switch {
	case errors.Is(err, ErrNotFound):
		httpx.NotFound(c, "Product not found.")
	case errors.Is(err, ErrInvalid):
		httpx.BadRequest(c, "That product is not available.")
	default:
		httpx.Internal(c, internalMsg)
	}
}
