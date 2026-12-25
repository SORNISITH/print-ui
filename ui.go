// Package printui:
//
//	printapi.Config{UI: printui.New(printui.Config{Prefix: "/print"})}
//
// Routes: GET /print  GET /print/order  GET /print/admin
// Custom: Config{Title: "Sok Print", CSS: ":root{--primary:#a30}", Texts: map[string]string{"Quantity": "ចំនួន"}}
package printui

import (
	"bytes"
	"embed"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

//go:embed web
var web embed.FS

var pageTemplate = template.Must(template.ParseFS(web, "web/page.html"))

// Config [Public]: settings of the pages.
type Config struct {
	Prefix   string            // "/print" (default)
	Title    string            // "Print shop" (default)
	Theme    string            // "auto" (default) | "light" | "dark"
	Scale    float64           // 1 (default), 1.25 is bigger
	CSS      string            // ":root{--primary:#a30}"
	Lang     string            // "en" (default)
	Texts    map[string]string // {"Quantity": "ចំនួន"}, English text -> your text
	LoginURL string            // "/login" (default), for the shop
}

// Module [Public]: pages for customers and the shop.
type Module struct{ config Config }

// New [Public]: creates the pages.
func New(config Config) *Module {
	or := func(value *string, fallback string) {
		if *value == "" {
			*value = fallback
		}
	}
	or(&config.Prefix, "/print")
	or(&config.Title, "Print shop")
	or(&config.Theme, "auto")
	or(&config.Lang, "en")
	or(&config.LoginURL, "/login")
	if config.Scale == 0 {
		config.Scale = 1
	}
	if config.Texts == nil {
		config.Texts = map[string]string{}
	}
	return &Module{config}
}

// Mount [Public]: mounts the pages; api is the address of print-api.
func (m *Module) Mount(router gin.IRouter, api string) error {
	c := m.config
	if c.Theme != "auto" && c.Theme != "light" && c.Theme != "dark" {
		return fmt.Errorf("print-ui: unknown Theme %q", c.Theme)
	}
	if !(c.Scale >= 0.5 && c.Scale <= 3) {
		return errors.New("print-ui: Scale must be 0.5 to 3")
	}
	base := ""
	if group, ok := router.(interface{ BasePath() string }); ok {
		base = strings.TrimRight(group.BasePath(), "/")
	}
	for path, mode := range map[string]string{"": "new", "/order": "order", "/admin": "admin"} {
		var page bytes.Buffer
		if err := pageTemplate.Execute(&page, map[string]any{
			"Config": c, "CSS": template.CSS(c.CSS), "Mode": mode, "Base": base + c.Prefix,
			"Settings": map[string]any{"mode": mode, "api": base + api, "base": base + c.Prefix, "login": c.LoginURL, "lang": c.Lang, "texts": c.Texts},
		}); err != nil {
			return fmt.Errorf("print-ui: %w", err)
		}
		router.GET(c.Prefix+path, func(g *gin.Context) { g.Data(http.StatusOK, "text/html; charset=utf-8", page.Bytes()) })
	}
	for name, kind := range map[string]string{"print.css": "text/css; charset=utf-8", "print.js": "text/javascript; charset=utf-8"} {
		data, err := web.ReadFile("web/" + name)
		if err != nil {
			return fmt.Errorf("print-ui: %w", err)
		}
		router.GET(c.Prefix+"/web/"+name, func(g *gin.Context) {
			g.Header("Cache-Control", "no-cache")
			g.Header("X-Content-Type-Options", "nosniff")
			g.Data(http.StatusOK, kind, data)
		})
	}
	return nil
}
