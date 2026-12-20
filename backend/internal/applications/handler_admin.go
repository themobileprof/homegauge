package applications

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/homegauge/homegauge/backend/internal/auth"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

func (h *Handler) RegisterAdmin(rg *gin.RouterGroup) {
	rg.GET("/cases", h.AdminListCases)
	rg.GET("/cases/:id", h.AdminGetCase)
	rg.PATCH("/cases/:id/status", h.AdminUpdateStatus)
	rg.POST("/cases/:id/assign", h.AdminAssign)
	rg.GET("/advisors", h.ListAdvisors)
	rg.GET("/reports/advisors", h.ReportAdvisors)
	rg.GET("/reports/buyers", h.ReportBuyers)
	rg.GET("/approvals", h.ListApprovals)
}

func (h *Handler) AdminListCases(c *gin.Context) {
	q := CaseQuery{IncludeClosed: true, Limit: 200}
	if c.Query("unassigned") == "1" || c.Query("assigned") == "unassigned" {
		q.Unassigned = true
	}
	if status := strings.TrimSpace(c.Query("status")); status != "" {
		q.Status = status
	}
	if raw := strings.TrimSpace(c.Query("advisor_id")); raw != "" {
		id, err := uuid.Parse(raw)
		if err != nil {
			httpx.BadRequest(c, "Invalid advisor id.")
			return
		}
		q.AssignedTo = &id
	}
	items, err := h.svc.ListCases(c.Request.Context(), q)
	if err != nil {
		httpx.Internal(c, "Could not load cases.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"cases": items})
}

func (h *Handler) AdminGetCase(c *gin.Context) {
	id, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return
	}
	app, err := h.svc.GetByID(c.Request.Context(), id)
	if errors.Is(err, ErrNotFound) {
		httpx.NotFound(c, "Case not found.")
		return
	}
	if err != nil {
		httpx.Internal(c, "Could not load case.")
		return
	}
	notes, _ := h.svc.ListNotes(c.Request.Context(), id)
	c.JSON(http.StatusOK, gin.H{"case": app, "notes": notes})
}

func (h *Handler) AdminUpdateStatus(c *gin.Context) {
	h.updateStatus(c, allCaseStatuses, "Invalid status.")
}

func (h *Handler) AdminAssign(c *gin.Context) {
	user := auth.CurrentUser(c)
	id, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return
	}
	var body struct {
		AdvisorID string `json:"advisor_id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		httpx.BadRequest(c, "advisor_id is required.")
		return
	}
	advisorID, err := uuid.Parse(body.AdvisorID)
	if err != nil {
		httpx.BadRequest(c, "Invalid advisor id.")
		return
	}
	app, err := h.svc.Assign(c.Request.Context(), user.ID, id, advisorID)
	if errors.Is(err, ErrNotFound) {
		httpx.NotFound(c, "Case not found.")
		return
	}
	if errors.Is(err, ErrInvalidAdvisor) {
		httpx.BadRequest(c, "Choose an active advisor.")
		return
	}
	if err != nil {
		httpx.Internal(c, "Could not assign advisor.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"case": app})
}

func (h *Handler) ListAdvisors(c *gin.Context) {
	items, err := h.svc.ListActiveAdvisors(c.Request.Context())
	if err != nil {
		httpx.Internal(c, "Could not load advisors.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"advisors": items})
}

func (h *Handler) ReportAdvisors(c *gin.Context) {
	rows, sum, err := h.svc.ReportAdvisors(c.Request.Context())
	if err != nil {
		httpx.Internal(c, "Could not load advisor report.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"advisors": rows, "summary": sum})
}

func (h *Handler) ReportBuyers(c *gin.Context) {
	rows, sum, err := h.svc.ReportBuyers(c.Request.Context())
	if err != nil {
		httpx.Internal(c, "Could not load homebuyer report.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"buyers": rows, "summary": sum})
}

func (h *Handler) ListApprovals(c *gin.Context) {
	items, err := h.svc.ListCases(c.Request.Context(), CaseQuery{
		Statuses: []string{"READY_FOR_SUBMISSION"},
		Limit:    100,
	})
	if err != nil {
		httpx.Internal(c, "Could not load approvals.")
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"cases": items,
		"note":  "When an advisor marks a case ready for submission, it appears here for a top-level status decision. Exception and lender-offer approvals will be added later.",
	})
}
