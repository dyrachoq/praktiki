package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"net/http"
	"time"

	"golang.org/x/oauth2"
)

func (s *server) cookie(w http.ResponseWriter, name, value string, age int) {
	http.SetCookie(w, &http.Cookie{Name: name, Value: value, Path: "/", Secure: s.secure, HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: age})
}

func (s *server) cleanup() {
	for now := range time.Tick(10 * time.Minute) {
		s.mu.Lock()
		for key, a := range s.sessions {
			if now.After(a.until) {
				delete(s.sessions, key)
			}
		}
		s.mu.Unlock()
	}
}

func (s *server) current(r *http.Request) *session {
	c, err := r.Cookie("session")
	if err != nil {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	a := s.sessions[c.Value]
	if a == nil || time.Now().After(a.until) {
		return nil
	}
	return a
}

func state(v string) string {
	sum := sha256.Sum256([]byte("login:" + v))
	return base64.RawURLEncoding.EncodeToString(sum[:])
}

func (s *server) login(w http.ResponseWriter, r *http.Request) {
	if s.db == nil {
		http.Redirect(w, r, "/?error=config", 303)
		return
	}
	v := oauth2.GenerateVerifier()
	s.cookie(w, "login", v, 600)
	http.Redirect(w, r, s.config.AuthCodeURL(state(v), oauth2.S256ChallengeOption(v), oauth2.SetAuthURLParam("prompt", "select_account")), 303)
}

func (s *server) callback(w http.ResponseWriter, r *http.Request) {
	fail := func() { http.Redirect(w, r, "/?error=google", 303) }
	c, err := r.Cookie("login")
	s.cookie(w, "login", "", -1)
	q := r.URL.Query()
	if s.db == nil || err != nil || q.Get("code") == "" || subtle.ConstantTimeCompare([]byte(state(c.Value)), []byte(q.Get("state"))) != 1 {
		fail()
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	defer cancel()
	t, err := s.config.Exchange(ctx, q.Get("code"), oauth2.VerifierOption(c.Value))
	if err != nil {
		fail()
		return
	}
	t.RefreshToken = ""
	client := oauth2.NewClient(context.Background(), oauth2.StaticTokenSource(t))
	client.Timeout = 20 * time.Second
	var user struct{ Sub, Name string }
	if fetch(ctx, client, "https://openidconnect.googleapis.com/v1/userinfo", &user) != nil || user.Sub == "" {
		fail()
		return
	}
	key := rand.Text()
	until := t.Expiry.Add(-time.Minute)
	if until.IsZero() || time.Until(until) < time.Second {
		fail()
		return
	}
	s.mu.Lock()
	s.sessions[key] = &session{sub: user.Sub, name: user.Name, client: client, until: until}
	s.mu.Unlock()
	s.cookie(w, "session", key, int(time.Until(until).Seconds()))
	http.Redirect(w, r, "/", 303)
}
