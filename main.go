package main

import (
	"context"
	"embed"
	"encoding/json"
	"io"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/oauth2"
)

//go:embed web
var assets embed.FS

type session struct {
	sub, name string
	client    *http.Client
	until     time.Time
	cacheMu   sync.Mutex
	imported  []map[string]any
	synced    time.Time
	refreshMu sync.Mutex
}
type server struct {
	db       *pgxpool.Pool
	config   oauth2.Config
	secure   bool
	mu       sync.Mutex
	sessions map[string]*session
}

func main() {
	addr := os.Getenv("LISTEN")
	if addr == "" {
		addr = "127.0.0.1:8787"
	}
	origin := strings.TrimRight(os.Getenv("APP_URL"), "/")
	if origin == "" {
		origin = "http://localhost:8787"
	}
	u, err := url.Parse(origin)
	if err != nil || u.Host == "" || u.Path != "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || (u.Scheme != "https" && !(u.Scheme == "http" && (u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1"))) {
		log.Fatal("APP_URL must be an HTTPS origin or localhost")
	}
	s := &server{sessions: map[string]*session{}, secure: u.Scheme == "https"}
	id, secret, dsn := os.Getenv("GOOGLE_CLIENT_ID"), os.Getenv("GOOGLE_CLIENT_SECRET"), os.Getenv("DATABASE_URL")
	if id != "" || secret != "" {
		if id == "" || secret == "" || dsn == "" {
			log.Fatal("Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and DATABASE_URL together")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
		defer cancel()
		s.db, err = pgxpool.New(ctx, dsn)
		if err != nil {
			log.Fatal("Invalid DATABASE_URL")
		}
		defer s.db.Close()
		if _, err = s.db.Exec(ctx, schema); err != nil {
			log.Fatal("Cannot initialize PostgreSQL: ", err)
		}
		const scope = "https://www.googleapis.com/auth/classroom."
		s.config = oauth2.Config{ClientID: id, ClientSecret: secret, RedirectURL: origin + "/auth/callback",
			Endpoint: oauth2.Endpoint{AuthURL: "https://accounts.google.com/o/oauth2/v2/auth", TokenURL: "https://oauth2.googleapis.com/token", AuthStyle: oauth2.AuthStyleInParams},
			Scopes:   []string{"openid", "profile", scope + "courses.readonly", scope + "coursework.me.readonly", scope + "rosters.readonly"}}
		go s.cleanup()
	}
	log.Printf("Практики: %s (Google: %v)", origin, s.db != nil)
	srv := http.Server{Addr: addr, Handler: s.routes(origin), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 100 * time.Second, IdleTimeout: 60 * time.Second}
	log.Fatal(srv.ListenAndServe())
}

func (s *server) routes(origin string) http.Handler {
	mux := http.NewServeMux()
	dir, _ := fs.Sub(assets, "web")
	mux.Handle("GET /", http.FileServerFS(dir))
	mux.HandleFunc("GET /auth/google", s.login)
	mux.HandleFunc("GET /auth/callback", s.callback)
	mux.HandleFunc("GET /api/session", func(w http.ResponseWriter, r *http.Request) {
		a := s.current(r)
		name := ""
		if a != nil {
			name = a.name
		}
		respond(w, map[string]any{"enabled": s.db != nil, "signedIn": a != nil, "name": name})
	})
	mux.HandleFunc("GET /api/tasks", s.tasks)
	mux.HandleFunc("GET /api/classroom", s.refresh)
	mux.HandleFunc("PUT /api/personal/{id}", s.personal)
	mux.HandleFunc("DELETE /api/personal/{id}", s.personal)
	mux.HandleFunc("PUT /api/plan/{course}/{work}", s.save)
	mux.HandleFunc("POST /api/logout", func(w http.ResponseWriter, r *http.Request) {
		if c, e := r.Cookie("session"); e == nil {
			s.mu.Lock()
			delete(s.sessions, c.Value)
			s.mu.Unlock()
		}
		s.cookie(w, "session", "", -1)
		w.WriteHeader(204)
	})
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != "GET" && r.Method != "HEAD" && r.Header.Get("Origin") != origin {
			http.Error(w, "Origin", 403)
			return
		}
		mux.ServeHTTP(w, r)
	})

	return handler
}

func respond(w http.ResponseWriter, data any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(data)
}

func decodeBody(w http.ResponseWriter, r *http.Request, maxBytes int64, dest any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBytes))
	dec.DisallowUnknownFields()
	return dec.Decode(dest) == nil && dec.Decode(new(any)) == io.EOF
}
