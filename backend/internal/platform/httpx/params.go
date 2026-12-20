package httpx

import (
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// ParamUUID parses a path parameter as a UUID. On failure it responds 400 with message and returns false.
func ParamUUID(c *gin.Context, name, message string) (uuid.UUID, bool) {
	id, err := uuid.Parse(c.Param(name))
	if err != nil {
		BadRequest(c, message)
		return uuid.Nil, false
	}
	return id, true
}
