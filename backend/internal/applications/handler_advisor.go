package applications

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/homegauge/homegauge/backend/internal/auth"
	"github.com/homegauge/homegauge/backend/internal/eligibility"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

func (h *Handler) RegisterAdvisor(rg *gin.RouterGroup) {
	rg.GET("/cases", h.ListCases)
	rg.GET("/cases/:id", h.GetCase)
	rg.PATCH("/cases/:id/status", h.UpdateStatus)
	rg.PATCH("/cases/:id/product", h.AdvisorSetProduct)
	rg.POST("/cases/:id/notes", h.AddNote)
	rg.GET("/cases/:id/notes", h.ListNotes)
	rg.GET("/cases/:id/suggestions", h.ListSuggestions)
	rg.POST("/suggestions/:id/resolve", h.ResolveSuggestion)
}

func (h *Handler) ListCases(c *gin.Context) {
	user := auth.CurrentUser(c)
	items, err := h.svc.ListAdvisorCases(c.Request.Context(), user.ID)
	if err != nil {
		httpx.Internal(c, "Could not load cases.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"cases": items})
}

func (h *Handler) GetCase(c *gin.Context) {
	user := auth.CurrentUser(c)
	id, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return
	}
	app, err := h.svc.GetAdvisorCase(c.Request.Context(), user.ID, id)
	if err != nil {
		respondCaseError(c, err, "This case is not assigned to you.")
		return
	}
	notes, _ := h.svc.ListNotes(c.Request.Context(), id)
	suggestions, _ := h.svc.ListSuggestions(c.Request.Context(), id)
	docs := h.checklist(c, app)
	var assessment *eligibility.Assessment
	if h.elig != nil {
		if app.AssessmentID != nil {
			if a, err := h.elig.Get(c.Request.Context(), app.UserID, *app.AssessmentID); err == nil {
				assessment = a
			}
		} else if a, err := h.elig.LatestForUser(c.Request.Context(), app.UserID); err == nil {
			assessment = a
		}
	}
	c.JSON(http.StatusOK, gin.H{"case": app, "notes": notes, "suggestions": suggestions, "documents": docs, "assessment": assessment})
}

func (h *Handler) AdvisorSetProduct(c *gin.Context) {
	id, ok := h.requireAssigned(c)
	if !ok {
		return
	}
	user := auth.CurrentUser(c)
	productID, ok := parseProductBody(c)
	if !ok {
		return
	}
	app, err := h.svc.SetPreferredProduct(c.Request.Context(), user.ID, id, productID)
	if err != nil {
		respondProductError(c, err, "Could not save product.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"case": app})
}

func (h *Handler) UpdateStatus(c *gin.Context) {
	if _, ok := h.requireAssigned(c); !ok {
		return
	}
	h.updateStatus(c, advisorWorkingStatuses, "Advisors can update working status only. An admin sets approved, rejected, completed, or cancelled.")
}

func (h *Handler) AddNote(c *gin.Context) {
	id, ok := h.requireAssigned(c)
	if !ok {
		return
	}
	user := auth.CurrentUser(c)
	var body struct {
		Body       string `json:"body" binding:"required"`
		Visibility string `json:"visibility"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		httpx.BadRequest(c, "Note body is required.")
		return
	}
	note, err := h.svc.AddNote(c.Request.Context(), user.ID, id, body.Body, body.Visibility)
	if err != nil {
		httpx.Internal(c, "Could not add note.")
		return
	}
	c.JSON(http.StatusCreated, gin.H{"note": note})
}

func (h *Handler) ListNotes(c *gin.Context) {
	id, ok := h.requireAssigned(c)
	if !ok {
		return
	}
	notes, err := h.svc.ListNotes(c.Request.Context(), id)
	if err != nil {
		httpx.Internal(c, "Could not load notes.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"notes": notes})
}

func (h *Handler) ListSuggestions(c *gin.Context) {
	id, ok := h.requireAssigned(c)
	if !ok {
		return
	}
	items, err := h.svc.ListSuggestions(c.Request.Context(), id)
	if err != nil {
		httpx.Internal(c, "Could not load suggestions.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"suggestions": items})
}

func (h *Handler) ResolveSuggestion(c *gin.Context) {
	user := auth.CurrentUser(c)
	id, ok := httpx.ParamUUID(c, "id", "Invalid suggestion id.")
	if !ok {
		return
	}
	var body struct {
		Status string `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		httpx.BadRequest(c, "status is required.")
		return
	}
	err := h.svc.ResolveSuggestion(c.Request.Context(), user.ID, id, body.Status)
	if errors.Is(err, ErrNotFound) {
		httpx.NotFound(c, "Work item not found.")
		return
	}
	if err != nil {
		httpx.BadRequest(c, "Could not resolve suggestion.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true})
}

// requireAssigned returns the case id from the path once it is confirmed to be the advisor's own case.
func (h *Handler) requireAssigned(c *gin.Context) (uuid.UUID, bool) {
	id, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return uuid.Nil, false
	}
	if _, err := h.svc.GetAdvisorCase(c.Request.Context(), auth.CurrentUser(c).ID, id); err != nil {
		respondCaseError(c, err, "This case is not assigned to you.")
		return uuid.Nil, false
	}
	return id, true
}
