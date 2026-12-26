package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestRoutes(t *testing.T) {
	const origin = "http://localhost:8787"
	s := &server{sessions: map[string]*session{"valid": {until: time.Now().Add(time.Hour)}, "expired": {until: time.Now().Add(-time.Minute)}}}
	handler := s.routes(origin)
	for _, tc := range []struct {
		method, path, session, origin, body string
		want                                int
	}{
		{"GET", "/api/tasks", "expired", "", "", 401},
		{"GET", "/api/classroom", "", "", "", 401},
		{"PUT", "/api/plan/1/2", "valid", "https://example.com", "{}", 403},
		{"PUT", "/api/plan/1/2", "valid", origin, "{}{}", 400},
		{"PUT", "/api/plan/1/2", "valid", origin, `{"priority":5}`, 400},
		{"PUT", "/api/plan/personal/2", "valid", origin, "{}", 400},
		{"POST", "/api/logout", "valid", origin, "", 204},
		{"GET", "/api/tasks", "valid", "", "", 401},
	} {
		req := httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body))
		req.Header.Set("Origin", tc.origin)
		req.AddCookie(&http.Cookie{Name: "session", Value: tc.session})
		resp := httptest.NewRecorder()
		handler.ServeHTTP(resp, req)
		if resp.Code != tc.want {
			t.Errorf("%s %s: got %d, want %d", tc.method, tc.path, resp.Code, tc.want)
		}
	}
}
