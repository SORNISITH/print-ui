package printui

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestPages(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	if err := New(Config{Title: "<b>Sok", Texts: map[string]string{"Quantity": "</script>"}}).Mount(r.Group("/x"), "/api/print"); err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{"/x/print": `id="sheet"`, "/x/print/order": `id="steps"`, "/x/print/admin": `id="rows"`, "/x/print/web/print.js": "fetch(", "/x/print/web/print.css": ":root"} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if body := w.Body.String(); w.Code != 200 || !strings.Contains(body, want) || strings.Contains(body, "<b>Sok") || strings.Contains(body, `"</script>`) {
			t.Error(path, w.Code, body[:min(len(body), 300)])
		}
	}
	for _, wrong := range []Config{{Theme: "pink"}, {Scale: 9}} {
		if New(wrong).Mount(gin.New(), "/api/print") == nil {
			t.Error("accepted: ", wrong)
		}
	}
}
