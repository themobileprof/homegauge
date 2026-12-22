package funding

import (
	"errors"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/homegauge/homegauge/backend/internal/auth"
	"github.com/homegauge/homegauge/backend/internal/platform/httpx"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

func (h *Handler) RegisterPublic(rg *gin.RouterGroup) {
	rg.POST("/webhooks/paystack", h.PaystackWebhook)
	rg.GET("/service-prices", h.PublicPrices)
}

// RegisterAdmin is the price list, for admins only.
func (h *Handler) RegisterAdmin(rg *gin.RouterGroup) {
	rg.GET("/service-prices", h.AdminPrices)
	rg.POST("/service-prices", h.AdminCreatePrice)
	rg.PUT("/service-prices/:key", h.AdminUpdatePrice)
}

func (h *Handler) RegisterCustomer(rg *gin.RouterGroup) {
	rg.GET("/applications/me/funding", h.Mine)
	rg.POST("/applications/me/funding/account", h.EnsureAccount)
	rg.POST("/applications/me/funding/charges/:oid/agree", h.AgreeCharge)
	rg.POST("/applications/me/funding/charges/:oid/decline", h.DeclineCharge)
}

// RegisterAdvisor needs a guard that limits the case in the path to the advisor it is assigned to.
func (h *Handler) RegisterAdvisor(rg *gin.RouterGroup, guardCase gin.HandlerFunc) {
	rg.GET("/cases/:id/funding", guardCase, h.AdvisorGet)
	rg.PATCH("/cases/:id/funding/obligations/:oid", guardCase, h.AdvisorPatchObligation)
	rg.GET("/service-prices", h.PublicPrices)
	rg.POST("/cases/:id/funding/services", guardCase, h.AdvisorAddService)
}

func (h *Handler) Mine(c *gin.Context) {
	user := auth.CurrentUser(c)
	snap, err := h.svc.SnapshotForUser(c.Request.Context(), user.ID)
	if errors.Is(err, ErrNotFound) {
		httpx.NotFound(c, "No active application yet. Complete eligibility and choose a product first.")
		return
	}
	if err != nil {
		httpx.Internal(c, "Could not load funding snapshot.")
		return
	}
	c.JSON(http.StatusOK, snap)
}

type ensureAccountBody struct {
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Phone     string `json:"phone"`
}

func (h *Handler) EnsureAccount(c *gin.Context) {
	user := auth.CurrentUser(c)
	var body ensureAccountBody
	_ = c.ShouldBindJSON(&body)
	acc, err := h.svc.EnsureAccount(c.Request.Context(), user.ID, body.FirstName, body.LastName, body.Phone)
	if errors.Is(err, ErrDisabled) {
		httpx.BadRequest(c, "Paystack is not configured on this server yet.")
		return
	}
	if errors.Is(err, ErrNotFound) {
		httpx.NotFound(c, "No active application yet.")
		return
	}
	if errors.Is(err, ErrInvalid) {
		httpx.BadRequest(c, "Choose a mortgage product first, then open your case collection account.")
		return
	}
	if err != nil {
		httpx.BadRequest(c, err.Error())
		return
	}
	c.JSON(http.StatusOK, gin.H{"account": acc})
}

func (h *Handler) AdvisorGet(c *gin.Context) {
	appID, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return
	}
	snap, err := h.svc.SnapshotForApp(c.Request.Context(), appID)
	if err != nil {
		httpx.Internal(c, "Could not load funding snapshot.")
		return
	}
	c.JSON(http.StatusOK, snap)
}

type patchObligationBody struct {
	Status string   `json:"status"`
	Note   string   `json:"note"`
	Amount *float64 `json:"amount"`
}

func (h *Handler) AdvisorPatchObligation(c *gin.Context) {
	appID, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return
	}
	oid, ok := httpx.ParamUUID(c, "oid", "Invalid obligation id.")
	if !ok {
		return
	}
	var body patchObligationBody
	if err := c.ShouldBindJSON(&body); err != nil || (body.Status == "" && body.Amount == nil) {
		httpx.BadRequest(c, "Provide a status or an amount.")
		return
	}
	o, err := h.svc.PatchObligation(c.Request.Context(), appID, oid, body.Status, body.Note, body.Amount)
	if errors.Is(err, ErrNotFound) {
		httpx.NotFound(c, "Obligation not found.")
		return
	}
	if errors.Is(err, ErrNeedsBuyer) {
		httpx.BadRequest(c, "Only the buyer can agree to a service fee.")
		return
	}
	if errors.Is(err, ErrInvalid) {
		httpx.BadRequest(c, "Status must be pending, waived, or paid_offline. A price can only change before the buyer answers.")
		return
	}
	if err != nil {
		httpx.Internal(c, "Could not update obligation.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"obligation": o})
}

func (h *Handler) PaystackWebhook(c *gin.Context) {
	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		c.Status(http.StatusBadRequest)
		return
	}
	sig := c.GetHeader("x-paystack-signature")
	if !h.svc.VerifyWebhookSignature(body, sig) {
		c.Status(http.StatusUnauthorized)
		return
	}
	if err := h.svc.HandleWebhook(c.Request.Context(), body); err != nil && !errors.Is(err, ErrNotFound) {
		httpx.Internal(c, "Webhook processing failed.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"received": true})
}

func (h *Handler) PublicPrices(c *gin.Context) {
	prices, err := h.svc.ListPrices(c.Request.Context(), true)
	if err != nil {
		httpx.Internal(c, "Could not load prices.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"prices": prices})
}

func (h *Handler) AdminPrices(c *gin.Context) {
	prices, err := h.svc.ListPrices(c.Request.Context(), false)
	if err != nil {
		httpx.Internal(c, "Could not load prices.")
		return
	}
	c.JSON(http.StatusOK, gin.H{"prices": prices})
}

func (h *Handler) AdminCreatePrice(c *gin.Context) { h.savePrice(c, true) }
func (h *Handler) AdminUpdatePrice(c *gin.Context) { h.savePrice(c, false) }

func (h *Handler) savePrice(c *gin.Context, create bool) {
	var body ServicePrice
	if err := c.ShouldBindJSON(&body); err != nil {
		httpx.BadRequest(c, "Invalid price.")
		return
	}
	if !create {
		body.Key = c.Param("key")
	}
	p, err := h.svc.SavePrice(c.Request.Context(), auth.CurrentUser(c).ID, body, create)
	switch {
	case errors.Is(err, ErrInvalid):
		httpx.BadRequest(c, "Check the name, stage and price. A switched-on service needs a price above zero.")
	case errors.Is(err, ErrConflict):
		httpx.Conflict(c, "A service with that key already exists.")
	case errors.Is(err, ErrNotFound):
		httpx.NotFound(c, "Service not found.")
	case err != nil:
		httpx.Internal(c, "Could not save the price.")
	default:
		c.JSON(http.StatusOK, gin.H{"price": p})
	}
}

func (h *Handler) AgreeCharge(c *gin.Context)   { h.answerCharge(c, true) }
func (h *Handler) DeclineCharge(c *gin.Context) { h.answerCharge(c, false) }

func (h *Handler) answerCharge(c *gin.Context, agree bool) {
	oid, ok := httpx.ParamUUID(c, "oid", "Invalid charge id.")
	if !ok {
		return
	}
	user := auth.CurrentUser(c)
	err := h.svc.AnswerCharge(c.Request.Context(), user.ID, oid, agree)
	switch {
	case errors.Is(err, ErrNotFound):
		httpx.NotFound(c, "Charge not found.")
		return
	case errors.Is(err, ErrNoPrice):
		httpx.BadRequest(c, "Your advisor hasn't confirmed this price yet.")
		return
	case errors.Is(err, ErrInvalid):
		httpx.BadRequest(c, "This charge was already answered.")
		return
	case err != nil:
		httpx.Internal(c, "Could not save your answer.")
		return
	}
	snap, err := h.svc.SnapshotForUser(c.Request.Context(), user.ID)
	if err != nil {
		httpx.Internal(c, "Could not load your fees.")
		return
	}
	c.JSON(http.StatusOK, snap)
}

type addServiceBody struct {
	ServiceKey string   `json:"service_key" binding:"required"`
	Amount     *float64 `json:"amount"`
}

func (h *Handler) AdvisorAddService(c *gin.Context) {
	appID, ok := httpx.ParamUUID(c, "id", "Invalid case id.")
	if !ok {
		return
	}
	var body addServiceBody
	if err := c.ShouldBindJSON(&body); err != nil {
		httpx.BadRequest(c, "Choose a service.")
		return
	}
	err := h.svc.AddServiceToCase(c.Request.Context(), appID, body.ServiceKey, body.Amount)
	switch {
	case errors.Is(err, ErrNotFound):
		httpx.NotFound(c, "Service not found.")
		return
	case errors.Is(err, ErrInvalid):
		httpx.BadRequest(c, "That service is switched off, or the price is invalid.")
		return
	case err != nil:
		httpx.Internal(c, "Could not add the service.")
		return
	}
	snap, err := h.svc.SnapshotForApp(c.Request.Context(), appID)
	if err != nil {
		httpx.Internal(c, "Could not load funding snapshot.")
		return
	}
	c.JSON(http.StatusOK, snap)
}
