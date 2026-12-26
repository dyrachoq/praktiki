package main

import (
	"context"
	"github.com/jackc/pgx/v5/pgxpool"
	"io"
	"net/http"
	"os"
	"strings"
	"testing"
)

type mockAPI func(*http.Request) (*http.Response, error)

func (f mockAPI) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestImport(t *testing.T) {
	c := &http.Client{Transport: mockAPI(func(r *http.Request) (*http.Response, error) {
		var body string
		switch r.URL.Path {
		case "/v1/courses":
			if r.URL.Query().Get("pageToken") == "" {
				body = `{"nextPageToken":"a+b"}`
			} else if r.URL.Query().Get("pageToken") == "a+b" {
				body = `{"courses":[{"id":"123","name":"МО"}]}`
			} else {
				t.Error("wrong token")
			}
		case "/v1/courses/123/courseWork":
			body = `{"courseWork":[{"id":"1","creatorId":"2","dueDate":{"year":2026,"month":12,"day":17},"dueTime":{"hours":22},"materials":[{"driveFile":{"driveFile":{"title":"PDF","alternateLink":"https://example.com"}}}]},{"id":"3"}]}`
		case "/v1/courses/123/courseWork/-/studentSubmissions":
			if r.URL.Query().Get("userId") != "me" {
				t.Error("not scoped to student")
			}
			body = `{"studentSubmissions":[{"courseWorkId":"1","state":"TURNED_IN","assignmentSubmission":{"attachments":[{"driveFile":{"title":"Report"}}]}}]}`
		case "/v1/courses/123/teachers":
			body = `{"teachers":[{"userId":"2","profile":{"name":{"fullName":"Иван Петров"}}}]}`
		default:
			t.Errorf("unexpected path %s", r.URL.Path)
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}
	tasks, err := importCourses(t.Context(), c, func(batch []map[string]any) {
		if len(batch) != 2 {
			t.Error("wrong batch")
		}
	})
	if err != nil || len(tasks) != 2 {
		t.Fatal(err, tasks)
	}
	a := tasks[0]
	if a["teacher"] != "Иван Петров" || a["due"] != "2026-12-17T22:00:00Z" || a["status"] != "TURNED_IN" || a["mine"].([]resource)[0].Title != "Report" || a["materials"].([]resource)[0].Title != "PDF" || tasks[1]["due"] != "" {
		t.Fatal(tasks)
	}
}
func TestValidate(t *testing.T) {
	if (plan{"2026-02-29", 1, 1}).valid() || (plan{"", 4, 1}).valid() || (plan{"", 0, 8}).valid() || !(plan{"2026-12-18", 0, -1}).valid() {
		t.Fatal("validation")
	}
}
func TestDatabase(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to use a disposable test database")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	s := &server{db: pool}
	if _, err = pool.Exec(ctx, schema); err != nil {
		t.Fatal(err)
	}
	a, b := plan{"2026-12-15", 3, 5}, plan{"", 1, -1}
	for _, u := range []struct {
		sub string
		p   plan
	}{{"test-a", b}, {"test-b", b}, {"test-a", a}} {
		if err = s.put(ctx, u.sub, "123/42", u.p); err != nil {
			t.Fatal(err)
		}
	}
	for sub, want := range map[string]plan{"test-a": a, "test-b": b} {
		p, err := s.plans(ctx, sub)
		if err != nil || p["123/42"] != want {
			t.Error(err, p)
		}
	}
}
