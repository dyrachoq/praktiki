package main

import (
	"context"
	"net/http"
	"strings"
	"time"
)

const schema = `CREATE TABLE IF NOT EXISTS calendar_plans (
 google_sub text NOT NULL, work_key text NOT NULL, planned date,
 priority int NOT NULL CHECK(priority BETWEEN 0 AND 3),
 color int NOT NULL CHECK(color BETWEEN -1 AND 7),
 PRIMARY KEY(google_sub,work_key));
 ALTER TABLE calendar_plans ADD COLUMN IF NOT EXISTS personal jsonb`

type plan struct {
	Day      string `json:"day"`
	Priority int    `json:"priority"`
	Color    int    `json:"color"`
}

func (s *server) save(w http.ResponseWriter, r *http.Request) {
	a := s.current(r)
	if a == nil {
		http.Error(w, "login", 401)
		return
	}
	key := r.PathValue("course") + "/" + r.PathValue("work")
	var p plan
	if !decodeBody(w, r, 1024, &p) || !p.valid() || len(key) > 250 || strings.Count(key, "/") != 1 || r.PathValue("course") == "personal" {
		http.Error(w, "bad plan", 400)
		return
	}
	if err := s.put(r.Context(), a.sub, key, p); err != nil {
		http.Error(w, "database", 500)
		return
	}
	w.WriteHeader(204)
}

func (p plan) valid() bool {
	if p.Day != "" {
		if _, err := time.Parse(time.DateOnly, p.Day); err != nil || strings.HasPrefix(p.Day, "0000") {
			return false
		}
	}
	return p.Priority >= 0 && p.Priority <= 3 && p.Color >= -1 && p.Color <= 7
}

func (s *server) put(ctx context.Context, sub, key string, p plan) error {
	_, err := s.db.Exec(ctx, `INSERT INTO calendar_plans (google_sub,work_key,planned,priority,color) VALUES ($1,$2,NULLIF($3,'')::date,$4,$5)
 ON CONFLICT(google_sub,work_key) DO UPDATE SET planned=excluded.planned, priority=excluded.priority,color=excluded.color`, sub, key, p.Day, p.Priority, p.Color)
	return err
}

func (s *server) plans(ctx context.Context, sub string) (map[string]plan, error) {
	rows, err := s.db.Query(ctx, `SELECT work_key,coalesce(to_char(planned,'YYYY-MM-DD'),''),priority,color FROM calendar_plans WHERE google_sub=$1`, sub)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	res := map[string]plan{}
	for rows.Next() {
		var key string
		var p plan
		if err := rows.Scan(&key, &p.Day, &p.Priority, &p.Color); err != nil {
			return nil, err
		}
		res[key] = p
	}
	return res, rows.Err()
}
