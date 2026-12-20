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

func (h *Handler) RegisterLender(rg *gin.RouterGroup) {
	rg.GET("/me", h.LenderMe)
	rg.GET("/pipeline", h.LenderPipeline)
	rg.GET("/cases/:id", h.LenderGetCase)
	rg.PATCH("/cases/:id/status", h.LenderUpdateStatus)
	rg.POST("/cases/:id/notes", h.LenderAddNote)
}

func (h *Handler) LenderMe(c *gin.Context) {
	user, lenderID, ok := h.requireLender(c)
	if !ok {
		return
	}
	org, err := h.svc.LenderOrg(c.Request.Context(), lenderID)
	if errors.Is(err, ErrNotFound) {
		httpx.NotFound(c, "Lender organisation not found.")
		return
	}
	if err != nil {
		httpx.Internal(c, "Could not load lender.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"lender": org, "email": user.Email})
}

func (h *Handler) LenderPipeline(c *gin.Context) {
	_, lenderID, ok := h.requireLender(c)
	if !ok {
		return
	}
	items, err := h.svc.ListLenderCases(c.Request.Context(), lenderID)
	if err != nil {
		httpx.Internal(c, "Could not load pipeline.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"cases": items})
}

func (h *Handler) LenderGetCase(c *gin.Context) {
	_, lenderID, ok := h.requireLender(c)
	if !ok {
		return
	}
	id, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return
	}
	app, err := h.svc.GetLenderCase(c.Request.Context(), lenderID, id)
	if err != nil {
		respondCaseError(c, err, "This file is not in your pipeline.")
		return
	}
	notes, _ := h.svc.ListNotesVisible(c.Request.Context(), id, []string{"customer", "lender"})
	docs := h.checklist(c, app)
	var assessment *eligibility.Assessment
	if h.elig != nil {
		if app.AssessmentID != nil {
			if a, err := h.elig.Get(c.Request.Context(), app.UserID, *app.AssessmentID); err == nil {
				assessment = a
			}
		}
	}
	c.JSON(http.StatusOK, gin.H{"case": app, "notes": notes, "documents": docs, "assessment": assessment})
}

func (h *Handler) LenderUpdateStatus(c *gin.Context) {
	_, lenderID, ok := h.requireLender(c)
	if !ok {
		return
	}
	if _, ok := h.requirePipelineCase(c, lenderID); !ok {
		return
	}
	h.updateStatus(c, lenderWorkingStatuses, "Lenders can mark in review or request more information. An admin records the top-level case outcome.")
}

func (h *Handler) LenderAddNote(c *gin.Context) {
	user, lenderID, ok := h.requireLender(c)
	if !ok {
		return
	}
	id, ok := h.requirePipelineCase(c, lenderID)
	if !ok {
		return
	}
	var body struct {
		Body       string `json:"body" binding:"required"`
		Visibility string `json:"visibility"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		httpx.BadRequest(c, "Note body is required.")
		return
	}
	vis := body.Visibility
	if vis == "" || vis == "internal" {
		vis = "lender"
	}
	note, err := h.svc.AddNote(c.Request.Context(), user.ID, id, body.Body, vis)
	if err != nil {
		httpx.Internal(c, "Could not add note.")
		return
	}
	c.JSON(http.StatusCreated, gin.H{"note": note})
}

func (h *Handler) requireLender(c *gin.Context) (auth.SessionUser, uuid.UUID, bool) {
	user := auth.CurrentUser(c)
	if user.LenderID == nil {
		httpx.Forbidden(c, "Your account is not linked to a lender. Ask an admin to attach it.")
		return user, uuid.Nil, false
	}
	return user, *user.LenderID, true
}

// requirePipelineCase returns the case id from the path once it is confirmed to be in the lender's pipeline.
// A case that does not exist responds the same way as one belonging to another lender.
func (h *Handler) requirePipelineCase(c *gin.Context, lenderID uuid.UUID) (uuid.UUID, bool) {
	id, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return uuid.Nil, false
	}
	_, err := h.svc.GetLenderCase(c.Request.Context(), lenderID, id)
	if errors.Is(err, ErrForbidden) || errors.Is(err, ErrNotFound) {
		httpx.Forbidden(c, "This file is not in your pipeline.")
		return uuid.Nil, false
	}
	if err != nil {
		httpx.Internal(c, "Could not load case.")
		return uuid.Nil, false
	}
	return id, true
}
