package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"sync"
	"time"
)

func (s *server) tasks(w http.ResponseWriter, r *http.Request) {
	a := s.current(r)
	if a == nil {
		http.Error(w, "login", 401)
		return
	}
	ctx := r.Context()
	p, err := s.plans(ctx, a.sub)
	if err != nil {
		http.Error(w, "database", 500)
		return
	}
	own, err := s.own(ctx, a.sub)
	if err != nil {
		http.Error(w, "database", 500)
		return
	}
	a.cacheMu.Lock()
	data, stamp := a.imported, a.synced
	a.cacheMu.Unlock()
	respond(w, map[string]any{"tasks": append(own, data...), "plans": p, "refresh": time.Since(stamp) > 2*time.Minute})
}

// Keep the last complete snapshot available to other tabs during an import.
func (s *server) refresh(w http.ResponseWriter, r *http.Request) {
	a := s.current(r)
	if a == nil {
		http.Error(w, "login", 401)
		return
	}
	start := time.Now()
	a.refreshMu.Lock()
	defer a.refreshMu.Unlock()
	if r.Context().Err() != nil {
		return
	}
	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("X-Accel-Buffering", "no")
	ctx, cancel := context.WithTimeout(r.Context(), 90*time.Second)
	defer cancel()
	enc := json.NewEncoder(w)
	// Course callbacks run concurrently. Only one may write at a time.
	var writes sync.Mutex
	send := func(batch []map[string]any) {
		writes.Lock()
		defer writes.Unlock()
		if enc.Encode(map[string]any{"tasks": batch}) != nil {
			cancel()
			return
		}
		http.NewResponseController(w).Flush()
	}
	if a.synced.After(start) {
		send(a.imported)
	} else {
		data, err := importCourses(ctx, a.client, send)
		if err != nil {
			code := 502
			if errors.Is(err, denied) {
				code = 403
			}
			enc.Encode(map[string]any{"error": code})
			return
		}
		a.cacheMu.Lock()
		a.imported, a.synced = data, time.Now()
		a.cacheMu.Unlock()
	}
	enc.Encode(map[string]bool{"complete": true})
}
