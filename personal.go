package main

import (
	"context"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

type personalTask struct {
	Title       string `json:"title"`
	Course      string `json:"course"`
	Teacher     string `json:"teacher"`
	Description string `json:"desc"`
	Due         string `json:"due"`
	Created     string `json:"created"`
	Status      string `json:"status"`
}

var personalID = regexp.MustCompile(`^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$`)

func (t *personalTask) valid() bool {
	t.Title = strings.TrimSpace(t.Title)
	t.Course = strings.TrimSpace(t.Course)
	if t.Course == "" {
		t.Course = "Личное"
	}
	if t.Title == "" || utf8.RuneCountInString(t.Title) > 200 || utf8.RuneCountInString(t.Course) > 200 || utf8.RuneCountInString(t.Teacher) > 200 || utf8.RuneCountInString(t.Description) > 10000 {
		return false
	}
	if t.Due != "" {
		if _, err := time.Parse(time.RFC3339, t.Due); err != nil {
			return false
		}
	}
	return t.Status == "CREATED" || t.Status == "DONE"
}

func (s *server) personal(w http.ResponseWriter, r *http.Request) {
	a := s.current(r)
	if a == nil {
		http.Error(w, "login", 401)
		return
	}
	id := r.PathValue("id")
	if !personalID.MatchString(id) {
		http.Error(w, "id", 400)
		return
	}
	key := "personal/" + id
	if r.Method == "DELETE" {
		_, err := s.db.Exec(r.Context(), `DELETE FROM calendar_plans WHERE google_sub=$1 AND work_key=$2 AND personal IS NOT NULL`, a.sub, key)
		if err != nil {
			http.Error(w, "database", 500)
			return
		}
		w.WriteHeader(204)
		return
	}
	var input struct {
		Task personalTask `json:"task"`
		Plan plan         `json:"plan"`
	}
	if !decodeBody(w, r, 65536, &input) || !input.Task.valid() || !input.Plan.valid() {
		http.Error(w, "bad task", 400)
		return
	}
	input.Task.Created = time.Now().UTC().Format(time.RFC3339)
	p := input.Plan
	var created string
	err := s.db.QueryRow(r.Context(), `INSERT INTO calendar_plans (google_sub,work_key,planned,priority,color,personal)
 VALUES ($1,$2,NULLIF($3,'')::date,$4,$5,$6)
 ON CONFLICT (google_sub,work_key) DO UPDATE SET planned=excluded.planned, priority=excluded.priority, color=excluded.color,
 personal=excluded.personal || jsonb_build_object('created',calendar_plans.personal->'created')
 RETURNING personal->>'created'`, a.sub, key, p.Day, p.Priority, p.Color, input.Task).Scan(&created)
	if err != nil {
		http.Error(w, "database", 500)
		return
	}
	respond(w, map[string]string{"created": created})
}

func (s *server) own(ctx context.Context, sub string) ([]map[string]any, error) {
	rows, err := s.db.Query(ctx, `SELECT work_key,personal FROM calendar_plans WHERE google_sub=$1 AND personal IS NOT NULL ORDER BY work_key`, sub)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	res := []map[string]any{}
	for rows.Next() {
		var id string
		var task map[string]any
		if err := rows.Scan(&id, &task); err != nil {
			return nil, err
		}
		task["id"] = id
		task["url"] = ""
		task["materials"] = []resource{}
		task["mine"] = []resource{}
		res = append(res, task)
	}
	return res, rows.Err()
}
