package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"golang.org/x/sync/errgroup"
	"net/http"
	"net/url"
	"time"
)

const api = "https://classroom.googleapis.com/v1/courses"

var denied = errors.New("access denied")

func fetch(ctx context.Context, c *http.Client, endpoint string, dest any) error {
	req, err := http.NewRequestWithContext(ctx, "GET", endpoint, nil)
	if err != nil {
		return err
	}
	res, err := c.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode == 403 || res.StatusCode == 401 {
		return denied
	}
	if res.StatusCode != 200 {
		return fmt.Errorf("Google status %d", res.StatusCode)
	}
	return json.NewDecoder(res.Body).Decode(dest)
}
func pages[T any](ctx context.Context, c *http.Client, path, field string) ([]T, error) {
	var all []T
	for token := ""; ; {
		var page map[string]json.RawMessage
		if err := fetch(ctx, c, api+path+"&pageToken="+url.QueryEscape(token), &page); err != nil {
			return nil, err
		}
		var items []T
		if b := page[field]; b != nil {
			if err := json.Unmarshal(b, &items); err != nil {
				return nil, err
			}
		}
		all = append(all, items...)
		if b := page["nextPageToken"]; b == nil {
			return all, nil
		} else if err := json.Unmarshal(b, &token); err != nil {
			return nil, err
		}
		if token == "" {
			return all, nil
		}
	}
}

type course struct{ ID, Name string }
type teacher struct {
	UserID  string
	Profile struct{ Name struct{ FullName string } }
}
type file struct{ Title, AlternateLink, URL string }
type material struct {
	DriveFile                *struct{ DriveFile file }
	Link, YouTubeVideo, Form *file
}
type resource struct {
	Title string `json:"title"`
	URL   string `json:"url"`
}

func links(items []material) []resource {
	list := []resource{}
	for _, m := range items {
		var f file
		switch {
		case m.DriveFile != nil:
			f = m.DriveFile.DriveFile
		case m.Link != nil:
			f = *m.Link
		case m.YouTubeVideo != nil:
			f = *m.YouTubeVideo
		case m.Form != nil:
			f = *m.Form
		default:
			continue
		}
		if f.URL == "" {
			f.URL = f.AlternateLink
		}
		if f.Title == "" {
			f.Title = "Материал"
		}
		list = append(list, resource{f.Title, f.URL})
	}
	return list
}

type work struct {
	ID, CreatorID, Title, Description, AlternateLink, CreationTime string
	DueDate                                                        *struct{ Year, Month, Day int }
	DueTime                                                        *struct{ Hours, Minutes, Seconds int }
	Materials                                                      []material
}

func (w work) deadline() string {
	d := w.DueDate
	if d == nil {
		return ""
	}
	h, m, s := 23, 59, 0
	if t := w.DueTime; t != nil {
		h, m, s = t.Hours, t.Minutes, t.Seconds
	}
	return time.Date(d.Year, time.Month(d.Month), d.Day, h, m, s, 0, time.UTC).Format(time.RFC3339)
}

type submission struct {
	CourseWorkID, State  string
	AssignmentSubmission struct {
		Attachments []struct{ DriveFile, Link, YouTubeVideo *file }
	}
}

func (sub submission) files() []resource {
	var ms []material
	for _, a := range sub.AssignmentSubmission.Attachments {
		f := a.DriveFile
		if f == nil {
			f = a.Link
		}
		ms = append(ms, material{Link: f, YouTubeVideo: a.YouTubeVideo})
	}
	return links(ms)
}
func importCourses(ctx context.Context, c *http.Client, send func([]map[string]any)) ([]map[string]any, error) {
	courses, err := pages[course](ctx, c, "?studentId=me&courseStates=ACTIVE&pageSize=100", "courses")
	if err != nil {
		return nil, err
	}
	sets := make([][]map[string]any, len(courses))
	group, gctx := errgroup.WithContext(ctx)
	group.SetLimit(4)
	for i, course := range courses {
		group.Go(func() error {
			prefix := "/" + url.PathEscape(course.ID)
			works, err := pages[work](gctx, c, prefix+"/courseWork?courseWorkStates=PUBLISHED&pageSize=100", "courseWork")
			if err != nil || len(works) == 0 {
				return err
			}
			var subs []submission
			var teachers []teacher
			lookups, ctx := errgroup.WithContext(gctx)
			lookups.Go(func() error {
				var err error
				subs, err = pages[submission](ctx, c, prefix+"/courseWork/-/studentSubmissions?userId=me&pageSize=100", "studentSubmissions")
				return err
			})
			lookups.Go(func() error {
				var err error
				teachers, err = pages[teacher](ctx, c, prefix+"/teachers?pageSize=100", "teachers")
				if errors.Is(err, denied) {
					return nil
				}
				return err
			})
			if err := lookups.Wait(); err != nil {
				return err
			}
			names := map[string]string{}
			for _, t := range teachers {
				names[t.UserID] = t.Profile.Name.FullName
			}
			byID := map[string]submission{}
			for _, sub := range subs {
				byID[sub.CourseWorkID] = sub
			}
			for _, w := range works {
				sub := byID[w.ID]
				sets[i] = append(sets[i], map[string]any{
					"id": course.ID + "/" + w.ID, "course": course.Name, "teacher": names[w.CreatorID],
					"title": w.Title, "desc": w.Description, "url": w.AlternateLink, "created": w.CreationTime, "due": w.deadline(),
					"materials": links(w.Materials), "mine": sub.files(), "status": sub.State,
				})
			}
			send(sets[i])
			return nil
		})
	}
	if err := group.Wait(); err != nil {
		return nil, err
	}
	tasks := []map[string]any{}
	for _, set := range sets {
		tasks = append(tasks, set...)
	}
	return tasks, nil
}
