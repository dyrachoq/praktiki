package main

import (
	"github.com/jackc/pgx/v5/pgxpool"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestPersonal(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires disposable database")
	}
	ctx := t.Context()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err = db.Exec(ctx, schema); err != nil {
		t.Fatal(err)
	}
	s := &server{db: db, sessions: map[string]*session{"alice": {sub: "alice", until: time.Now().Add(time.Hour)}, "bob": {sub: "bob", until: time.Now().Add(time.Hour)}}}
	const id = "a1234567-abcd-4567-aaaa-123456789012"
	request := func(sub, method, body string, want int) string {
		r := httptest.NewRequest(method, "/api/personal/"+id, strings.NewReader(body))
		r.SetPathValue("id", id)
		r.AddCookie(&http.Cookie{Name: "session", Value: sub})
		w := httptest.NewRecorder()
		s.personal(w, r)
		if w.Code != want {
			t.Fatalf("%s %s got %d: %s", sub, method, w.Code, w.Body.String())
		}
		return w.Body.String()
	}
	payload := `{"task":{"title":"Моя работа","status":"CREATED","due":"2026-12-21T05:30:00Z"},"plan":{"day":"2026-12-17","priority":1,"color":5}}`
	request("anon", "PUT", payload, 401)
	request("alice", "PUT", strings.Replace(payload, "Моя работа", " ", 1), 400)
	stamp := request("alice", "PUT", payload, 200)
	if request("alice", "PUT", strings.Replace(payload, "CREATED", "DONE", 1), 200) != stamp {
		t.Fatal("created changed")
	}
	request("bob", "DELETE", "", 204)
	own, err := s.own(ctx, "alice")
	if err != nil || len(own) != 1 || own[0]["status"] != "DONE" {
		t.Fatal(own, err)
	}
	if other, err := s.own(ctx, "bob"); err != nil || len(other) > 0 {
		t.Fatal("isolation", err)
	}
	p, err := s.plans(ctx, "alice")
	if err != nil || p["personal/"+id].Day != "2026-12-17" {
		t.Fatal(p, err)
	}
	request("alice", "DELETE", "", 204)
	if own, err = s.own(ctx, "alice"); err != nil || len(own) > 0 {
		t.Fatal("delete", err)
	}
}
func TestStreamAndSnapshot(t *testing.T) {
	var fail atomic.Bool
	client := &http.Client{Transport: mockAPI(func(r *http.Request) (*http.Response, error) {
		body := "{}"
		switch r.URL.Path {
		case "/v1/courses":
			body = `{"courses":[{"id":"123","name":"МО"}]}`
		case "/v1/courses/123/courseWork":
			body = `{"courseWork":[{"id":"1","title":"Test"}]}`
		}
		code := 200
		if fail.Load() {
			code = 403
		}
		return &http.Response{StatusCode: code, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}
	a := &session{client: client, until: time.Now().Add(time.Hour)}
	s := server{sessions: map[string]*session{"ok": a}}
	run := func() string {
		r := httptest.NewRequest("GET", "/api/classroom", nil)
		r.AddCookie(&http.Cookie{Name: "session", Value: "ok"})
		w := httptest.NewRecorder()
		s.refresh(w, r)
		return w.Body.String()
	}
	if body := run(); !strings.Contains(body, `"id":"123/1"`) || !strings.Contains(body, `"complete":true`) {
		t.Fatal(body)
	}
	stamp := a.synced
	fail.Store(true)
	if body := run(); !strings.Contains(body, `"error":403`) || stamp != a.synced || len(a.imported) != 1 {
		t.Fatal(body)
	}
}
