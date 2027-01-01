// Demo of print-ui: go run ./example, then open http://127.0.0.1:8121
package main

import (
	_ "embed"
	"html/template"
	"log"
	"net/http"

	printui "github.com/SORNISITH/print-ui"
	themeui "github.com/SORNISITH/theme-ui"
	"github.com/gin-gonic/gin"
)

//go:embed index.html
var pageText string

var page = template.Must(template.New("page").Parse(pageText))

// check [Private]: stops the demo on a setup error.
func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}

func main() {
	orders := []gin.H{
		{"code": "P-2026", "product": "cards", "quantity": 200, "name": "Dara", "phone": "012 345 678", "status": "new", "price": 1200},
	}

	r := gin.New()
	check(themeui.New(themeui.Config{Router: r, Pick: func(c *gin.Context) themeui.Theme {
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		return theme
	}}).Init())
	r.GET("/", func(c *gin.Context) {
		if name, set := c.GetQuery("theme"); set {
			if theme, ok := themeui.Find(name); ok {
				c.SetCookie("theme", theme.Name, 0, "/", "", false, true)
			} else {
				c.SetCookie("theme", "", -1, "/", "", false, true)
			}
			c.Redirect(http.StatusSeeOther, "/")
			return
		}
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		c.Header("Content-Type", "text/html; charset=utf-8")
		if err := page.Execute(c.Writer, gin.H{"Themes": themeui.Themes, "Theme": theme}); err != nil {
			log.Print(err)
		}
	})

	api := r.Group("/api/print")
	api.GET("/products", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"currency": "USD", "max_size": 100 << 20, "rush_percent": 50,
			"products": []gin.H{
				{"id": "cards", "name": "Name cards", "unit": "piece", "sizes": []gin.H{{"w": 90, "h": 54}}, "max": []int{0, 0}, "bleed": 3, "dpi": 300, "days": 2, "amounts": []int{100, 200, 500}, "options": []any{}},
				{"id": "flyers", "name": "Flyers A5", "unit": "piece", "sizes": []gin.H{{"w": 148, "h": 210}}, "max": []int{297, 420}, "bleed": 3, "dpi": 300, "days": 2, "amounts": []int{100, 500, 1000}, "options": []any{}},
			},
		})
	})
	api.POST("/price", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"total": 1200, "lines": []gin.H{{"name": "Print", "cents": 1200}}})
	})
	api.POST("/orders", func(c *gin.Context) { c.JSON(http.StatusCreated, orders[0]) })
	api.POST("/track", func(c *gin.Context) { c.JSON(http.StatusOK, orders[0]) })
	api.GET("/admin/orders", func(c *gin.Context) { c.JSON(http.StatusOK, orders) })

	check(printui.New(printui.Config{Prefix: "/print", Title: "Sok Print"}).Mount(r, "/api/print"))
	check(r.Run("127.0.0.1:8121"))
}
