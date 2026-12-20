package applications

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/homegauge/homegauge/backend/internal/auth"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

func (h *Handler) RegisterCustomer(rg *gin.RouterGroup) {
	rg.GET("/applications/me", h.Mine)
	rg.POST("/applications/request-advisor", h.RequestAdvisor)
	rg.PATCH("/applications/me/product", h.SetMyProduct)
}

func (h *Handler) Mine(c *gin.Context) {
	user := auth.CurrentUser(c)
	app, ok := h.myApplication(c, user.ID)
	if !ok {
		return
	}
	docs := h.checklist(c, app)
	notes, _ := h.svc.ListNotesVisible(c.Request.Context(), app.ID, []string{"customer"})
	c.JSON(http.StatusOK, gin.H{"application": app, "documents": docs, "notes": notes})
}

func (h *Handler) RequestAdvisor(c *gin.Context) {
	user := auth.CurrentUser(c)
	app, err := h.svc.RequestAdvisor(c.Request.Context(), user.ID)
	if err != nil {
		httpx.Internal(c, "Could not request advisor.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"application": app, "message": "An advisor has been notified."})
}

func (h *Handler) SetMyProduct(c *gin.Context) {
	user := auth.CurrentUser(c)
	app, ok := h.myApplication(c, user.ID)
	if !ok {
		return
	}
	productID, ok := parseProductBody(c)
	if !ok {
		return
	}
	app, err := h.svc.SetPreferredProduct(c.Request.Context(), user.ID, app.ID, productID)
	if err != nil {
		respondProductError(c, err, "Could not save product choice.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"application": app})
}

func (h *Handler) myApplication(c *gin.Context, userID uuid.UUID) (*Application, bool) {
	app, err := h.svc.GetMine(c.Request.Context(), userID)
	if errors.Is(err, ErrNotFound) {
		httpx.NotFound(c, "No active application yet.")
		return nil, false
	}
	if err != nil {
		httpx.Internal(c, "Could not load application.")
		return nil, false
	}
	return app, true
}
