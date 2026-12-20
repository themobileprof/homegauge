package auth

import "github.com/gin-gonic/gin"

const userContextKey = "auth_user"

// SetCurrentUser stores the signed-in user on the request. Only the auth middleware should call it.
func SetCurrentUser(c *gin.Context, user SessionUser) {
	c.Set(userContextKey, user)
}

// LookupCurrentUser returns the signed-in user, if there is one.
func LookupCurrentUser(c *gin.Context) (SessionUser, bool) {
	raw, ok := c.Get(userContextKey)
	if !ok {
		return SessionUser{}, false
	}
	user, ok := raw.(SessionUser)
	return user, ok
}

// CurrentUser returns the signed-in user. It panics when the route is not behind the auth middleware.
func CurrentUser(c *gin.Context) SessionUser {
	return c.MustGet(userContextKey).(SessionUser)
}
