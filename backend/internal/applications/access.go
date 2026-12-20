package applications

import (
	"context"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/homegauge/homegauge/backend/internal/auth"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

// These guards protect routes that other packages own but whose access depends on the case.
// Each reads the path's "id" and stops the request when the signed-in user may not go further.

// GuardAssignedCase allows only the advisor the case is assigned to.
func (h *Handler) GuardAssignedCase(c *gin.Context) {
	h.requireAssigned(c)
}

// GuardAdvisorDocument allows only documents of buyers with a case assigned to the advisor.
func (h *Handler) GuardAdvisorDocument(c *gin.Context) {
	guardDocument(c, func(ctx context.Context, docID uuid.UUID) (bool, error) {
		return h.svc.advisorMayAccessDocument(ctx, auth.CurrentUser(c).ID, docID)
	})
}

// GuardLenderDocument allows only documents of buyers with a case in the lender's pipeline.
func (h *Handler) GuardLenderDocument(c *gin.Context) {
	_, lenderID, ok := h.requireLender(c)
	if !ok {
		return
	}
	guardDocument(c, func(ctx context.Context, docID uuid.UUID) (bool, error) {
		return h.svc.lenderMayAccessDocument(ctx, lenderID, docID)
	})
}

// guardDocument responds to a refusal as not found, so it does not reveal which documents exist.
func guardDocument(c *gin.Context, allowed func(ctx context.Context, docID uuid.UUID) (bool, error)) {
	id, ok := httpx.ParamUUID(c, "id", "Invalid document id.")
	if !ok {
		return
	}
	ok, err := allowed(c.Request.Context(), id)
	if err != nil {
		httpx.Internal(c, "Could not check document access.")
		return
	}
	if !ok {
		httpx.NotFound(c, "Document not found.")
	}
}

// Documents are matched to cases through the buyer, as the case checklist does: a document
// uploaded under an earlier case still appears on the buyer's current one.

func (s *Service) advisorMayAccessDocument(ctx context.Context, advisorID, docID uuid.UUID) (bool, error) {
	var ok bool
	err := s.db.QueryRowContext(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM documents d
			JOIN mortgage_applications a ON a.user_id = d.user_id
			WHERE d.id = $1 AND a.assigned_advisor_id = $2
		)
	`, docID, advisorID).Scan(&ok)
	return ok, err
}

func (s *Service) lenderMayAccessDocument(ctx context.Context, lenderID, docID uuid.UUID) (bool, error) {
	var ok bool
	err := s.db.QueryRowContext(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM documents d
			JOIN mortgage_applications a ON a.user_id = d.user_id
			JOIN mortgage_products mp ON mp.id = a.preferred_product_id AND mp.deleted_at IS NULL
			JOIN lenders ln ON ln.id = mp.lender_id AND ln.deleted_at IS NULL
			WHERE d.id = $1 AND ln.id = $2 AND a.status::text = ANY($3::text[])
		)
	`, docID, lenderID, lenderVisibleStatuses).Scan(&ok)
	return ok, err
}
